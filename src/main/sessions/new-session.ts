/**
 * Baustein „Neue Session“: startet mit `claude --bg` eine
 * Session im Hintergrund. Angehängt wird danach wie an jede andere.
 */
import { stripVTControlCharacters } from '../../shared/terminal/vt-control'
import { Failed, failureOf } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import type { StartSessionResult } from '../../shared/session'
import type { StartPhase } from '../../shared/session-progress'
import { timeOperation } from '../../shared/util/timing'
import { cwdMatches, pathPlatformFor, type PathPlatform } from '../../shared/path-containment'
import { backgroundedAttachId, newSessionArguments } from '../../shared/claude/claude-cli'
import { bypassDisclaimerArguments, commandNames } from '../adapters/claude-cli'
import { resolveFolder } from '../environment/folders'
import type { AttachId, Backgrounded, ClaudeCli, ShellResult, StartInput } from '../ports/claude-cli'
import type { ClaudeData } from '../ports/claude-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { HostPlatform } from '../ports/host-platform'
import { isAttached } from '../terminal/terminals'
import type { Disposable } from '../ports/disposable'
import { WindowPart, type ScopeOf } from '../page/window-scope'
import type { Page } from '../ports/page'

/** Die laufenden Starts, mit dem Fenster, das sie verlangt hat, seiner Umgebung und deren Pfadregeln. */
const pending = new Map<Promise<StartSessionResult>, { owner: Page; environmentPath: string; platform: PathPlatform }>()
/**
 * Neue Sessions, die ihr Fenster noch nicht angehängt hat. Nur dieses darf es:
 * Sonst käme ihm ein anderes Fenster derselben Ordner zuvor. Dazu die kurze
 * ID aus dem Start: `claude agents` nennt eine frische Session oft noch nicht.
 */
const reserved = new Map<string, { owner: Page; attachId: AttachId }>()

export type { StartInput }

/** Was der Start von außen braucht. Kommt aus dem Zusammenbau (app/compose.ts). */
export interface NewSessionDependencies {
  platform: Pick<HostPlatform, 'id'>
  cli: Pick<ClaudeCli, 'startInBackground'>
  data: Pick<ClaudeData, 'startedSessionId' | 'bypassDisclaimerAccepted'>
  /** Prüft den Startordner. */
  files: EnvironmentFiles
  /** Die volle ID zu einer kurzen, nach `claude agents`. */
  sessionIdOf(attachId: string): Promise<string | undefined>
  /** Der Bereich des Fensters, dem die Reservierung gehört (`page/window-scope.ts`). */
  scopeOf: ScopeOf
}

/**
 * `claude` in einem Terminal, das das Fenster zeigt (start-terminal.ts). `stop`
 * beendet den Prozess vorzeitig.
 */
export type RunInTerminal = (args: readonly string[], cwd: string, stop?: AbortSignal) => Promise<ShellResult>

/** So oft schaut die App nach, ob der Hinweis zu `bypassPermissions` bestätigt ist. */
const BYPASS_POLL_MS = 250

/**
 * Vor einem Start mit `bypassPermissions` im Terminal: `claude --bg` verlangt
 * den bestätigten Hinweis, zeigt ihn aber nie selbst, auch nicht in einem
 * Terminal. Darum fragt die App erst ohne Terminal. Verlangt Claude Code den
 * Hinweis, zeigt es ihn interaktiv im Terminal; sobald der Nutzer bestätigt,
 * beendet die App diesen Prozess, und der Start geht weiter.
 *
 * Gibt die Session zurück, wenn sie schon ohne Terminal startete. `undefined`:
 * Der Start geht im Terminal weiter, etwa weil der Ordner noch bestätigt werden muss.
 */
async function confirmBypassDisclaimer(
  run: RunInTerminal,
  { cli, data }: Pick<NewSessionDependencies, 'cli' | 'data'>,
  input: StartInput,
  cwd: string
): Promise<Backgrounded | undefined> {
  try {
    return await cli.startInBackground(input, cwd)
  } catch (error) {
    // Etwas anderes, etwa der Ordner: Der Start im Terminal fragt danach.
    if (failureOf(error).kind !== 'bypass-disclaimer') return undefined
  }
  const accepted = new AbortController()
  const timer = setInterval(() => {
    if (data.bypassDisclaimerAccepted()) accepted.abort()
  }, BYPASS_POLL_MS)
  try {
    await run(bypassDisclaimerArguments, cwd, accepted.signal)
  } finally {
    clearInterval(timer)
  }
  if (!data.bypassDisclaimerAccepted()) {
    throw new Failed('cli-failed', messages().failures.newSession.bypassDeclined)
  }
  return undefined
}

/** Wie `startInBackground`, aber im Terminal: Rückfragen beantwortet der Nutzer dort. */
async function runInTerminal(
  run: RunInTerminal,
  dependencies: Pick<NewSessionDependencies, 'cli' | 'data'>,
  input: StartInput,
  cwd: string
): Promise<Backgrounded> {
  if (input.permissionMode === 'bypassPermissions') {
    const started = await confirmBypassDisclaimer(run, dependencies, input, cwd)
    if (started) return started
  }
  const { stdout, exitCode } = await run(newSessionArguments(input), cwd)
  const attachId = exitCode === 0 ? backgroundedAttachId(stdout, true) : undefined
  if (!attachId) {
    throw new Failed('ended-in-terminal', messages().failures.newSession.endedInTerminal(commandNames.start, exitCode))
  }
  return { attachId, output: stripVTControlCharacters(stdout) }
}

async function start(
  dependencies: NewSessionDependencies,
  environmentPath: string,
  input: StartInput,
  progress: (phase: StartPhase) => void,
  viaTerminal: RunInTerminal | undefined
): Promise<{ sessionId: string; attachId: AttachId }> {
  const { platform, cli, data, files, sessionIdOf } = dependencies
  const cwd = await resolveFolder(files, environmentPath, input.folder)
  if (!cwd) {
    throw new Failed('invalid-input', messages().failures.newSession.notAFolder(input.folder))
  }
  progress('launching')
  const launchedAt = Date.now()
  const { attachId, output } = await timeOperation('sessions:start.cli', () =>
    viaTerminal ? runInTerminal(viaTerminal, dependencies, input, cwd) : cli.startInBackground(input, cwd)
  )
  // Die App führt jede Session unter ihrer vollen ID.
  const text = messages().failures.newSession
  progress('discovering')
  if (platform.id === 'win32') {
    const found = await timeOperation('sessions:start.job-state', () =>
      data.startedSessionId(attachId, cwd, launchedAt)
    )
    if (found) return { sessionId: found, attachId }
  }
  const sessionId = await timeOperation('sessions:start.identify', () => sessionIdOf(attachId)).catch(
    (error: unknown) => {
      throw new Failed('cli-failed', `${text.listFailed(attachId)}\n${String(error)}`)
    }
  )
  if (!sessionId) throw new Failed('cli-failed', `${text.notListed(attachId)}\n${output}`)
  return { sessionId, attachId }
}

/**
 * Ein Fehler ist ein normales Ergebnis: Die Oberfläche zeigt seine Meldung.
 * Mit `viaTerminal` läuft `claude --bg` in einem Terminal, das das Fenster
 * zeigt, damit Claude Code dort selbst nach einer Bestätigung fragen kann.
 */
export function startNewSession(
  dependencies: NewSessionDependencies,
  environmentPath: string,
  input: StartInput,
  owner: Page,
  progress: (phase: StartPhase) => void = () => {},
  viaTerminal?: RunInTerminal
): Promise<StartSessionResult> {
  const result: Promise<StartSessionResult> = start(dependencies, environmentPath, input, progress, viaTerminal)
    .then(
      ({ sessionId, attachId }): StartSessionResult => {
        // Ihr Fenster kann sie schon angehängt haben, weil sie im Hintergrund läuft.
        if (!owner.isDestroyed() && !isAttached(sessionId)) {
          reserved.set(sessionId, { owner, attachId })
          reservedOfWindow.of(dependencies.scopeOf(owner), () => ({ dispose: () => releaseNewSessionsOf(owner) }))
        }
        return { ok: true, sessionId }
      },
      (error: unknown): StartSessionResult => ({
        ok: false,
        failure: failureOf(error)
      })
    )
    .finally(() => pending.delete(result))
  pending.set(result, { owner, environmentPath, platform: pathPlatformFor(dependencies.platform.id) })
  return result
}

/**
 * Kann eine Session aus einem Start in `started` auch zur Umgebung `asking`
 * gehören? Ja, wenn einer der Pfade den anderen enthält: Eine Session gehört
 * zu jeder Umgebung, in der ihr Arbeitsordner liegt (`cwdMatches`), und der
 * Startordner kann ein Unterordner sein.
 */
function mayShareSessions(started: string, asking: string, platform: PathPlatform): boolean {
  return cwdMatches(started, asking, platform) || cwdMatches(asking, started, platform)
}

/**
 * Darf `asking` die Session anhängen? Läuft gerade ein Start eines anderen
 * Fensters, dessen Session auch zur Umgebung von `asking` gehören kann
 * (dieselbe, ein Ober- oder Unterordner), wartet das darauf: Erst danach steht
 * fest, welche Session neu ist. Ein Start in einer fremden Umgebung hält es
 * nicht auf (sessions/46): Seine Session liegt dort nicht. Kennt der Aufrufer
 * die Umgebung von `asking` nicht, wartet es auf jeden Start, sicherheitshalber.
 * Hat `asking` sie gerade gestartet, kommt ihre kurze ID aus dem Start mit.
 */
export async function mayAttach(
  sessionId: string,
  asking: Page,
  environmentPath?: string
): Promise<false | { attachId?: AttachId | undefined }> {
  await Promise.all(
    [...pending]
      .filter(
        ([, start]) =>
          start.owner.id !== asking.id &&
          (environmentPath === undefined || mayShareSessions(start.environmentPath, environmentPath, start.platform))
      )
      .map(([result]) => result)
  )
  const reservation = reserved.get(sessionId)
  if (reservation && reservation.owner.id !== asking.id) return false
  reserved.delete(sessionId)
  return { attachId: reservation?.attachId }
}

/** Was ein Fenster reserviert hat, endet mit seinem Bereich. */
const reservedOfWindow = new WindowPart<Disposable>()

/** Gibt frei, was ein Fenster noch nicht angehängt hat. */
export function releaseNewSessionsOf(owner: Page): void {
  for (const [sessionId, reservation] of reserved) {
    if (reservation.owner.id === owner.id) reserved.delete(sessionId)
  }
}
