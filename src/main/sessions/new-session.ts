/**
 * Baustein „Neue Session“: startet mit `claude --bg` eine
 * Session im Hintergrund. Angehängt wird danach wie an jede andere.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { stripVTControlCharacters } from '../../shared/terminal/vt-control'
import { Failed, failureOf } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import type { StartSessionResult } from '../../shared/session'
import type { StartPhase } from '../../shared/session-progress'
import { timeOperation } from '../../shared/util/timing'
import { pathPlatformFor } from '../../shared/path-containment'
import {
  backgroundedAttachId,
  bypassDisclaimerArguments,
  commandNames,
  newSessionArguments
} from '../../shared/claude/claude-cli'
import { resolveFolder } from '../environment'
import type { AttachId, Backgrounded, ClaudeCli, ShellResult, StartInput } from '../ports/claude-cli'
import type { ClaudeData } from '../ports/claude-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { HostPlatform } from '../ports/host-platform'
import type { Terminals } from '../terminal'
import type { Page } from '../ports/page'

export type { StartInput }

/** Was der Start von außen braucht. Kommt aus dem Zusammenbau (app/compose.ts). */
export interface NewSessionDependencies {
  platform: Pick<HostPlatform, 'id'>
  cli: Pick<ClaudeCli, 'startInBackground'>
  data: Pick<ClaudeData, 'startedSessionId' | 'bypassDisclaimerAccepted'>
  /** Prüft den Startordner. */
  files: EnvironmentFiles
  /** Die volle ID zu einer kurzen, nach `claude agents`. */
  sessionIdOf(attachId: string): Promise<SessionId | undefined>
  /**
   * Der Zugang zu den Sessions (`terminal/terminals.ts`): Solange ein Start läuft,
   * warten Anhängen in seiner Umgebung; danach ist die neue Session seinem Fenster
   * reserviert, mit der kurzen ID aus dem Start (`claude agents` nennt eine
   * frische Session oft noch nicht).
   */
  terminals: Pick<Terminals, 'beginStart'>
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
  environmentPath: AbsolutePath,
  input: StartInput,
  progress: (phase: StartPhase) => void,
  viaTerminal: RunInTerminal | undefined
): Promise<{ sessionId: SessionId; attachId: AttachId }> {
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
  environmentPath: AbsolutePath,
  input: StartInput,
  owner: Page,
  progress: (phase: StartPhase) => void = () => {},
  viaTerminal?: RunInTerminal
): Promise<StartSessionResult> {
  const done = dependencies.terminals.beginStart(owner, environmentPath, pathPlatformFor(dependencies.platform.id))
  return start(dependencies, environmentPath, input, progress, viaTerminal).then(
    ({ sessionId, attachId }): StartSessionResult => {
      done({ id: sessionId, attachId })
      return { ok: true, sessionId }
    },
    (error: unknown): StartSessionResult => {
      done()
      return { ok: false, failure: failureOf(error) }
    }
  )
}
