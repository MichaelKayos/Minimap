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
import { worktreeLocation } from '../../shared/git/new-worktree'
import { fillWorktreePlaceholders, worktreeEnvironment, type AgentWorktree } from '../../shared/git/worktree-agent'
import { worktreeName } from '../../shared/git/worktrees'
import type { WorktreeRequest } from '../../shared/new-session'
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
  sessionIdOf(attachId: string): Promise<string | undefined>
  /**
   * Der Zugang zu den Sessions (`terminal/terminals.ts`): Solange ein Start läuft,
   * warten Anhängen in seiner Umgebung; danach ist die neue Session seinem Fenster
   * reserviert, mit der kurzen ID aus dem Start (`claude agents` nennt eine
   * frische Session oft noch nicht).
   */
  terminals: Pick<Terminals, 'beginStart'>
  /**
   * Die Worktrees der Umgebung (worktree-management/04): `create` legt einen
   * neuen an, `rootsOf` nennt die vorhandenen. Ohne sie startet jede Session
   * im Ordner selbst.
   */
  worktrees?: {
    rootsOf(environmentPath: string): readonly string[]
    create(
      environmentPath: string,
      request: Extract<WorktreeRequest, { kind: 'new' }>
    ): Promise<
      { path: string; branch: string; base: string } | { reason: NewWorktreeReason; detail?: string | undefined }
    >
    /**
     * Bereitet einen gerade angelegten Worktree vor (worktree-management/06):
     * Dateien nach `.worktreeinclude`, dann die Befehle, mit den Variablen des
     * Worktrees (`worktreeEnvironment`). Ohne sie startet die Session gleich nach dem Anlegen.
     */
    prepare?(
      environmentPath: string,
      worktreePath: string,
      worktree: AgentWorktree,
      report: { phase(step: 'copying' | 'setup'): void; output(text: string): void }
    ): Promise<PrepareResult>
    /**
     * Name, Branch, Basis und Port-Block eines Worktrees der Umgebung, für
     * Umgebungsvariablen und Platzhalter (worktree-management/07). Vergibt den
     * Block beim ersten Start darin. Nie eine Ausnahme: Unbekanntes bleibt leer.
     * Ohne sie startet die Session ohne Variablen, die Platzhalter werden leer.
     */
    agentWorktreeOf?(environmentPath: string, worktreePath: string): Promise<AgentWorktree>
  }
}

/** Wie `prepareWorktree` in `src/main/git/` endet. */
type PrepareResult =
  | { ok: true }
  | { ok: false; step: 'copy'; ignored: true }
  | { ok: false; step: 'copy'; files: string[] }
  | { ok: false; step: 'setup'; command: string; exitCode: number }
  | { ok: false; step: 'setup'; command: string; reason: 'missing' | 'timeout' | 'cancelled' | 'failed' }

/** Warum kein Worktree entstand, wie `createWorktree` in `src/main/git/` es sagt. */
type NewWorktreeReason = 'unavailable' | 'exists' | 'exit' | 'missing' | 'timeout' | 'failed' | 'refused'

/**
 * `claude` in einem Terminal, das das Fenster zeigt (start-terminal.ts). `stop`
 * beendet den Prozess vorzeitig; `env` kommt zu den Variablen der Plattform
 * dazu (worktree-management/07).
 */
export type RunInTerminal = (
  args: readonly string[],
  cwd: string,
  stop?: AbortSignal,
  env?: Readonly<Record<string, string>>
) => Promise<ShellResult>

/** Zusätzliche Umgebungsvariablen für `claude`, etwa die des Worktrees. */
type ExtraEnvironment = Readonly<Record<string, string>> | undefined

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
  cwd: string,
  env: ExtraEnvironment
): Promise<Backgrounded | undefined> {
  try {
    return await (env ? cli.startInBackground(input, cwd, env) : cli.startInBackground(input, cwd))
  } catch (error) {
    // Etwas anderes, etwa der Ordner: Der Start im Terminal fragt danach.
    if (failureOf(error).kind !== 'bypass-disclaimer') return undefined
  }
  const accepted = new AbortController()
  const timer = setInterval(() => {
    if (data.bypassDisclaimerAccepted()) accepted.abort()
  }, BYPASS_POLL_MS)
  try {
    await (env
      ? run(bypassDisclaimerArguments, cwd, accepted.signal, env)
      : run(bypassDisclaimerArguments, cwd, accepted.signal))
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
  cwd: string,
  env: ExtraEnvironment
): Promise<Backgrounded> {
  if (input.permissionMode === 'bypassPermissions') {
    const started = await confirmBypassDisclaimer(run, dependencies, input, cwd, env)
    if (started) return started
  }
  const args = newSessionArguments(input)
  const { stdout, exitCode } = await (env ? run(args, cwd, undefined, env) : run(args, cwd))
  const attachId = exitCode === 0 ? backgroundedAttachId(stdout, true) : undefined
  if (!attachId) {
    throw new Failed('ended-in-terminal', messages().failures.newSession.endedInTerminal(commandNames.start, exitCode))
  }
  return { attachId, output: stripVTControlCharacters(stdout) }
}

/** Die Meldung einer gescheiterten Vorbereitung, als Text der Oberfläche. */
function preparationMessage(result: Exclude<PrepareResult, { ok: true }>): string {
  const text = messages().failures.newSession
  if (result.step === 'copy')
    return 'ignored' in result ? text.ignoredUnknown : text.copyFailed(result.files.join(', '))
  return 'exitCode' in result
    ? text.setupExit(result.command, result.exitCode)
    : text.setupStopped(result.command, text.setupReasons[result.reason])
}

/**
 * Bereitet den neuen Worktree vor. Scheitert es, bleibt er; der Fehler
 * `preparation-failed` lässt die Oberfläche „Trotzdem starten“ anbieten.
 */
async function prepareCreated(
  worktrees: NonNullable<NewSessionDependencies['worktrees']>,
  environmentPath: string,
  worktreePath: string,
  worktree: AgentWorktree,
  progress: (phase: StartPhase) => void,
  output: (text: string) => void
): Promise<void> {
  if (!worktrees.prepare) return
  const prepared = await timeOperation('sessions:start.prepare', () =>
    worktrees.prepare!(environmentPath, worktreePath, worktree, { phase: progress, output })
  )
  if (!prepared.ok) throw new Failed('preparation-failed', preparationMessage(prepared))
}

/**
 * Wo die Session startet: `path` ist die Umgebung, ein vorhandener Worktree
 * oder ein neuer; mit Worktree dazu, was der Agent über ihn erfährt (`worktree`,
 * worktree-management/07).
 */
interface Place {
  path: string
  worktree?: AgentWorktree | undefined
}

/**
 * Der Ordner, in dem die Session startet: die Umgebung, ein vorhandener
 * Worktree oder ein neuer, den Minimap jetzt anlegt. `created` erfährt den
 * neuen, sobald es ihn gibt; er bleibt, auch wenn der Start danach scheitert.
 */
async function placeOf(
  { worktrees, platform }: Pick<NewSessionDependencies, 'worktrees' | 'platform'>,
  environmentPath: string,
  worktree: WorktreeRequest | undefined,
  progress: (phase: StartPhase) => void,
  created: (made: { path: string; branch: string; base: string }) => void
): Promise<string> {
  if (!worktree) return environmentPath
  const text = messages().failures.newSession
  if (!worktrees) throw new Failed('gone', text.notAWorktree)
  if (worktree.kind === 'existing') {
    const known = worktrees.rootsOf(environmentPath)
    const pathPlatform = pathPlatformFor(platform.id)
    const same = (root: string) =>
      cwdMatches(root, worktree.path, pathPlatform) && cwdMatches(worktree.path, root, pathPlatform)
    if (!known.some(same)) throw new Failed('gone', text.notAWorktree)
    return worktree.path
  }
  progress('worktree')
  const result = await timeOperation('sessions:start.worktree', () => worktrees.create(environmentPath, worktree))
  if ('reason' in result) {
    const reason = text.worktreeFailed(text.worktreeReasons[result.reason])
    throw new Failed('cli-failed', result.detail ? `${reason}\n${result.detail}` : reason)
  }
  created(result)
  return result.path
}

/**
 * Wie `placeOf`, mit dem, was der Agent über den Worktree erfährt
 * (worktree-management/07). Einen neuen Worktree bereitet es danach vor, mit
 * denselben Variablen wie `claude` (worktree-management/06); ein vorhandener
 * (auch „Trotzdem starten“) wird nicht vorbereitet.
 */
async function placeWithWorktree(
  dependencies: Pick<NewSessionDependencies, 'worktrees' | 'platform'>,
  environmentPath: string,
  worktree: WorktreeRequest | undefined,
  progress: (phase: StartPhase) => void,
  created: (path: string) => void,
  output: (text: string) => void = () => {}
): Promise<Place> {
  let made: { path: string; branch: string; base: string } | undefined
  const path = await placeOf(dependencies, environmentPath, worktree, progress, (result) => {
    made = result
    created(result.path)
  })
  const { worktrees } = dependencies
  const agent =
    worktree && worktrees?.agentWorktreeOf ? await worktrees.agentWorktreeOf(environmentPath, path) : undefined
  if (made && worktrees) {
    const facts = agent ?? { name: worktreeName(made.path), branch: made.branch, base: made.base }
    await prepareCreated(worktrees, environmentPath, made.path, facts, progress, output)
  }
  return agent ? { path, worktree: agent } : { path }
}

async function start(
  dependencies: NewSessionDependencies,
  environmentPath: string,
  input: StartInput,
  progress: (phase: StartPhase) => void,
  viaTerminal: RunInTerminal | undefined,
  place: () => Promise<Place>
): Promise<{ sessionId: string; attachId: AttachId }> {
  const { platform, cli, data, files, sessionIdOf } = dependencies
  const { path: root, worktree } = await place()
  const cwd = await resolveFolder(files, root, input.folder)
  if (!cwd) {
    throw new Failed('invalid-input', messages().failures.newSession.notAFolder(input.folder))
  }
  // Was der Agent über seinen Worktree erfährt: Platzhalter jeder Vorlage, ohne Worktree leer, und die Variablen.
  const env = worktree && worktreeEnvironment(worktree)
  const filled: StartInput =
    input.prompt === undefined ? input : { ...input, prompt: fillWorktreePlaceholders(input.prompt, worktree) }
  progress('launching')
  const launchedAt = Date.now()
  const { attachId, output } = await timeOperation('sessions:start.cli', () =>
    viaTerminal
      ? runInTerminal(viaTerminal, dependencies, filled, cwd, env)
      : env
        ? cli.startInBackground(filled, cwd, env)
        : cli.startInBackground(filled, cwd)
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
 * Wo eine Session arbeiten kann, die gerade startet, über die bekannten
 * Worktrees hinaus: ein vorhandener Worktree, oder der Ort, an dem ein neuer
 * entsteht (sein genauer Ordner steht erst nach `git` fest).
 */
function startFolders(
  environmentPath: string,
  worktree: WorktreeRequest | undefined,
  platform: PathPlatform
): string[] {
  if (worktree?.kind === 'existing') return [worktree.path]
  const location = worktree?.kind === 'new' ? worktreeLocation(environmentPath, 'x', platform) : undefined
  return location ? [location.folder] : []
}

/**
 * Ein Fehler ist ein normales Ergebnis: Die Oberfläche zeigt seine Meldung.
 * Mit `viaTerminal` läuft `claude --bg` in einem Terminal, das das Fenster
 * zeigt, damit Claude Code dort selbst nach einer Bestätigung fragen kann.
 * Mit `worktree` startet sie in einem Worktree (worktree-management/04); ein
 * neuer bleibt, auch wenn der Start danach scheitert, und das Ergebnis nennt ihn.
 * `output` bekommt die Ausgabe der Vorbereitung eines neuen Worktrees (worktree-management/06).
 */
export function startNewSession(
  dependencies: NewSessionDependencies,
  environmentPath: string,
  input: StartInput,
  owner: Page,
  progress: (phase: StartPhase) => void = () => {},
  viaTerminal?: RunInTerminal,
  worktree?: WorktreeRequest,
  output?: (text: string) => void
): Promise<StartSessionResult> {
  const pathPlatform = pathPlatformFor(dependencies.platform.id)
  // Vor dem ersten `await`: Anhängen in der Umgebung und am Ort des Worktrees wartet ab jetzt.
  const done = dependencies.terminals.beginStart(
    owner,
    environmentPath,
    pathPlatform,
    startFolders(environmentPath, worktree, pathPlatform)
  )
  let created: string | undefined
  const place = () =>
    placeWithWorktree(
      dependencies,
      environmentPath,
      worktree,
      progress,
      (path) => {
        created = path
      },
      output
    )
  return start(dependencies, environmentPath, input, progress, viaTerminal, place).then(
    ({ sessionId, attachId }): StartSessionResult => {
      done({ id: sessionId, attachId })
      return { ok: true, sessionId }
    },
    (error: unknown): StartSessionResult => {
      done()
      return { ok: false, failure: failureOf(error), ...(created !== undefined && { worktree: created }) }
    }
  )
}
