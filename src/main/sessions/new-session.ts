/**
 * Baustein „Neue Session“: startet mit `claude --bg` eine
 * Session im Hintergrund. Angehängt wird danach wie an jede andere.
 */
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { stripVTControlCharacters } from '../../shared/terminal/vt-control'
import { Failed, failureOf } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import type { StartSessionResult } from '../../shared/session'
import type { CopyNote, StartPhase } from '../../shared/session-progress'
import { timeOperation } from '../../shared/util/timing'
import { pathPlatformFor, sameFolder } from '../../shared/path-containment'
import { fillWorktreePlaceholders, worktreeEnvironment, type AgentWorktree } from '../../shared/git/worktree-agent'
import {
  preparationCancelled,
  type NewWorktreeFailure,
  type PrepareResult,
  type TicketCopy
} from '../../shared/git/worktree-preparation'
import type { SetupOrigin } from '../../shared/git/worktree-setup'
import { gitFolder } from '../../shared/git/worktrees'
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
  sessionIdOf(attachId: string): Promise<SessionId | undefined>
  /**
   * Der Zugang zu den Sessions (`terminal/terminals.ts`): Solange ein Start läuft,
   * warten Anhängen in seiner Umgebung; danach ist die neue Session seinem Fenster
   * reserviert, mit der kurzen ID aus dem Start (`claude agents` nennt eine
   * frische Session oft noch nicht).
   */
  terminals: Pick<Terminals, 'beginStart'>
  /**
   * Die Worktrees der Umgebung (worktree-management/04): `create` legt einen
   * neuen an, `rootsOf` nennt die vorhandenen.
   */
  worktrees: {
    rootsOf(environmentPath: string): readonly string[]
    /** Eine Session startet im vorhandenen Worktree: Er ist nicht mehr der halbe aus diesem Lauf (Q42). */
    noteUsed(environmentPath: string, path: string): void
    /**
     * Der Ordner, in dem neue Worktrees der Umgebung entstehen, nach dem Ort aus
     * „Workflow konfigurieren“ (worktree-management/05), wie ihn Dialog und
     * Anlegen zuletzt lasen. Ohne `await`: Der Start meldet ihn vor dem ersten.
     */
    locationFolderOf(environmentPath: string): string | undefined
    /**
     * `signal` bricht `worktree add` ab und entfernt den halben Worktree wieder
     * (worktree-management/19); `ticket`: ob die Datei des Tickets mitkam
     * (worktree-management/25).
     */
    create(
      environmentPath: string,
      request: Extract<WorktreeRequest, { kind: 'new' }>,
      signal?: AbortSignal
    ): Promise<{ path: string; branch: string; base: string; ticket?: TicketCopy } | NewWorktreeFailure>
    /**
     * Bereitet einen Worktree vor (worktree-management/06): Dateien nach
     * `.worktreeinclude`, dann die Befehle, mit den Variablen des Worktrees
     * (`worktreeEnvironment`); die Befehle nur nach Zustimmung (Q34). Mit
     * `approved` (nach „Ausführen“) nur die Befehle.
     */
    prepare(
      environmentPath: string,
      worktreePath: string,
      worktree: AgentWorktree,
      report: {
        phase(step: 'copying' | 'setup'): void
        output(text: string): void
        /** `.worktreeinclude` traf keine Datei (worktree-management/25). */
        nothing?: (() => void) | undefined
        approved?: readonly string[] | undefined
        /** Bricht Kopieren und Befehle ab (worktree-management/19). */
        signal?: AbortSignal | undefined
      }
    ): Promise<PrepareResult>
    /**
     * Merkt, ob die Vorbereitung bis zum Ende lief (worktree-management/19);
     * „nicht vorbereitet“ zeigt Ticket 20.
     */
    markPrepared(environmentPath: string, worktreePath: string, prepared: boolean): void
    /**
     * Name, Branch, Basis und Port-Block eines Worktrees der Umgebung, für
     * Umgebungsvariablen und Platzhalter (worktree-management/07). Vergibt den
     * Block beim ersten Start darin. Nie eine Ausnahme: Unbekanntes bleibt leer.
     */
    agentWorktreeOf(environmentPath: string, worktreePath: string): Promise<AgentWorktree>
  }
}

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
    return await cli.startInBackground(input, cwd, env)
  } catch (error) {
    // Etwas anderes, etwa der Ordner: Der Start im Terminal fragt danach.
    if (failureOf(error).kind !== 'bypass-disclaimer') return undefined
  }
  const accepted = new AbortController()
  const timer = setInterval(() => {
    if (data.bypassDisclaimerAccepted()) accepted.abort()
  }, BYPASS_POLL_MS)
  try {
    await run(bypassDisclaimerArguments, cwd, accepted.signal, env)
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
  const { stdout, exitCode } = await run(args, cwd, undefined, env)
  const attachId = exitCode === 0 ? backgroundedAttachId(stdout, true) : undefined
  if (!attachId) {
    throw new Failed('ended-in-terminal', messages().failures.newSession.endedInTerminal(commandNames.start, exitCode))
  }
  return { attachId, output: stripVTControlCharacters(stdout) }
}

/** Die Meldung einer gescheiterten Vorbereitung, als Text der Oberfläche. */
function preparationMessage(result: Exclude<PrepareResult, { ok: true } | { approval: string[] }>): string {
  const text = messages().failures.newSession
  if ('cancelled' in result) return text.preparationCancelled
  if (result.step === 'copy')
    return 'ignored' in result ? text.ignoredUnknown : text.copyFailed(result.files.join(', '))
  return 'exitCode' in result
    ? text.setupExit(result.command, result.exitCode)
    : text.setupStopped(result.command, text.setupReasons[result.reason])
}

/**
 * Was ein gescheiterter Start noch nennt: den Worktree, den er schon anlegte
 * (er bleibt), die Befehle der Vorbereitung, die auf Zustimmung warten (Q34),
 * den halb angelegten Worktree und Git's erste Zeile (worktree-management/17).
 */
interface StartNotes {
  created?: string | undefined
  approval?: string[] | undefined
  /** Woher die Befehle kommen (worktree-management/19). */
  origins?: SetupOrigin[] | undefined
  incomplete?: string | undefined
  gitMessage?: string | undefined
  /** Die Datei des Tickets musste in den neuen Worktree mit (worktree-management/25); nicht im Ergebnis. */
  ticket?: TicketCopy | undefined
}

/**
 * Wo die Session startet: `path` ist die Umgebung, ein vorhandener Worktree
 * oder ein neuer; mit Worktree dazu, was der Agent über ihn erfährt (`worktree`,
 * worktree-management/07).
 */
interface Place {
  path: AbsolutePath
  worktree?: AgentWorktree | undefined
}

/**
 * Der Ordner, in dem die Session startet: die Umgebung, ein vorhandener
 * Worktree oder ein neuer, den Minimap jetzt anlegt. `notes.created` nennt
 * den neuen, sobald es ihn gibt; er bleibt, auch wenn der Start danach scheitert.
 */
async function placeOf(
  { worktrees, platform }: Pick<NewSessionDependencies, 'worktrees' | 'platform'>,
  environmentPath: string,
  worktree: WorktreeRequest,
  progress: (phase: StartPhase) => void,
  notes: StartNotes,
  signal: AbortSignal | undefined
): Promise<string> {
  const text = messages().failures.newSession
  if (worktree.kind === 'existing') {
    const known = worktrees.rootsOf(environmentPath)
    const pathPlatform = pathPlatformFor(platform.id)
    if (!known.some((root) => sameFolder(root, worktree.path, pathPlatform)))
      throw new Failed('gone', text.notAWorktree)
    worktrees.noteUsed(environmentPath, worktree.path)
    return worktree.path
  }
  progress('worktree')
  // Ohne Signal kein drittes Argument: Der Aufruf bleibt, wie er war.
  const result = await timeOperation('sessions:start.worktree', () =>
    signal ? worktrees.create(environmentPath, worktree, signal) : worktrees.create(environmentPath, worktree)
  )
  if ('reason' in result) {
    // Abgebrochen (worktree-management/19): Der halbe Worktree ist schon wieder weg.
    if (result.reason === 'cancelled') throw new Failed('worktree-cancelled', text.worktreeCancelled)
    notes.gitMessage = result.gitMessage
    // Halb angelegt (worktree-management/17): kein neuer Versuch darin, erst „Entfernen“ oder „Erneut anlegen“.
    if (result.reason === 'incomplete') {
      notes.incomplete = result.worktree
      throw new Failed('worktree-incomplete', text.worktreeIncomplete)
    }
    throw new Failed('cli-failed', text.worktreeFailed(text.worktreeReasons[result.reason]))
  }
  notes.created = result.path
  notes.ticket = result.ticket
  return result.path
}

/**
 * Die Befehle, die ein Start vorbereiten soll: alles bei einem neuen Worktree,
 * nach „Ausführen“ nur die zugelassenen Befehle (Q34); ein vorhandener ohne
 * Zustimmung (auch „Trotzdem starten“) wird nicht vorbereitet.
 */
function preparationOf(worktree: WorktreeRequest): { approved: readonly string[] | undefined } | undefined {
  if (worktree.kind === 'new') return { approved: undefined }
  return worktree.setup === undefined ? undefined : { approved: worktree.setup }
}

/**
 * Bereitet den Worktree vor. Scheitert es, bleibt er; der Fehler
 * `preparation-failed` lässt die Oberfläche „Trotzdem starten“ anbieten,
 * `setup-approval` fragt nach den Befehlen (Q34).
 */
async function prepare(
  { worktrees }: Pick<NewSessionDependencies, 'worktrees'>,
  environmentPath: string,
  place: { path: string; worktree: AgentWorktree },
  report: StartReport,
  approved: readonly string[] | undefined,
  notes: StartNotes
): Promise<void> {
  const prepared = await timeOperation('sessions:start.prepare', () =>
    worktrees.prepare(environmentPath, place.path, place.worktree, {
      phase: report.progress,
      output: report.output,
      // Nichts traf .worktreeinclude (worktree-management/25); die Datei des Tickets zählt hier nicht.
      nothing: () => report.copyNote('nothing'),
      approved,
      ...(report.signal && { signal: report.signal })
    })
  )
  // Nicht bis zum Ende vorbereitet, auch ohne Zustimmung: „nicht vorbereitet“ (worktree-management/19, Ticket 20).
  worktrees.markPrepared(environmentPath, place.path, prepared.ok)
  if (prepared.ok) return
  if (preparationCancelled(prepared)) throw cancelledPreparation()
  if ('approval' in prepared) {
    notes.approval = prepared.approval
    notes.origins = prepared.origins
    throw new Failed('setup-approval', prepared.approval.join('\n'))
  }
  throw new Failed('preparation-failed', preparationMessage(prepared))
}

/** Was der Start meldet und womit er abgebrochen wird (worktree-management/19). */
interface StartReport {
  progress: (phase: StartPhase) => void
  output: (text: string) => void
  signal?: AbortSignal | undefined
  /** Was beim Kopieren herauskam (worktree-management/25). */
  copyNote: (note: CopyNote) => void
  /** Der Ordner des neuen Worktrees, sobald Git ihn nennt: Ab dann hält ihn dieser Start (worktree-management/18). */
  hold: (folder: string) => void
}

/** Abgebrochen, während der Worktree schon stand: Er bleibt, nicht vorbereitet (worktree-management/19). */
const cancelledPreparation = (): Failed =>
  new Failed('preparation-cancelled', messages().failures.newSession.preparationCancelled)

/** Die Datei des Tickets fehlt im Worktree: Der Aufbau zeigt das, der Start geht weiter (worktree-management/25). */
function reportTicket({ ticket }: StartNotes, report: StartReport): void {
  if (ticket?.copied === false) report.copyNote({ notCopied: ticket.path })
}

/**
 * Wie `placeOf`, mit dem, was der Agent über den Worktree erfährt
 * (worktree-management/07). Einen neuen Worktree bereitet es danach vor, mit
 * denselben Variablen wie `claude` (worktree-management/06).
 */
async function placeWithWorktree(
  dependencies: Pick<NewSessionDependencies, 'worktrees' | 'platform'>,
  environmentPath: AbsolutePath,
  worktree: WorktreeRequest | undefined,
  report: StartReport,
  notes: StartNotes
): Promise<Place> {
  if (!worktree) return { path: environmentPath }
  const created = await placeOf(dependencies, environmentPath, worktree, report.progress, notes, report.signal)
  reportTicket(notes, report)
  const path = gitFolder(created)
  // Vor dem ersten weiteren `await`: Aufräumen, Entfernen und „Vorbereiten“ sehen ihn ab jetzt als gehalten.
  if (worktree.kind === 'new') report.hold(path)
  // `worktree add` war fertig, bevor der Abbruch griff: Der Worktree bleibt, nicht vorbereitet.
  if (report.signal?.aborted && worktree.kind === 'new') {
    dependencies.worktrees.markPrepared(environmentPath, path, false)
    throw cancelledPreparation()
  }
  const place = { path, worktree: await dependencies.worktrees.agentWorktreeOf(environmentPath, path) }
  const preparation = preparationOf(worktree)
  if (preparation) await prepare(dependencies, environmentPath, place, report, preparation.approved, notes)
  // Erst danach abgebrochen: `claude` startet nicht mehr.
  if (report.signal?.aborted) throw cancelledPreparation()
  return place
}

async function start(
  dependencies: NewSessionDependencies,
  input: StartInput,
  progress: (phase: StartPhase) => void,
  viaTerminal: RunInTerminal | undefined,
  place: () => Promise<Place>
): Promise<{ sessionId: SessionId; attachId: AttachId }> {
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
    viaTerminal ? runInTerminal(viaTerminal, dependencies, filled, cwd, env) : cli.startInBackground(filled, cwd, env)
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
 * Worktrees hinaus: ein vorhandener Worktree, oder der Ordner, in dem ein
 * neuer entsteht (nach dem Ort aus „Workflow konfigurieren“; sein genauer
 * Ordner steht erst nach `git` fest).
 */
function startFolders(
  worktrees: Pick<NewSessionDependencies['worktrees'], 'locationFolderOf'>,
  environmentPath: string,
  worktree: WorktreeRequest | undefined
): string[] {
  if (worktree?.kind === 'existing') return [worktree.path]
  const folder = worktree?.kind === 'new' ? worktrees.locationFolderOf(environmentPath) : undefined
  return folder === undefined ? [] : [folder]
}

/**
 * Ein Fehler ist ein normales Ergebnis: Die Oberfläche zeigt seine Meldung.
 * Mit `viaTerminal` läuft `claude --bg` in einem Terminal, das das Fenster
 * zeigt, damit Claude Code dort selbst nach einer Bestätigung fragen kann.
 * Mit `worktree` startet sie in einem Worktree (worktree-management/04); ein
 * neuer bleibt, auch wenn der Start danach scheitert, und das Ergebnis nennt
 * ihn, ebenso die Befehle der Vorbereitung, die auf Zustimmung warten (Q34).
 * `output` bekommt die Ausgabe der Vorbereitung (worktree-management/06).
 * `signal` bricht Anlegen, Kopieren und Vorbereiten ab (worktree-management/19).
 * `copyNote` erfährt, was beim Kopieren herauskam (worktree-management/25).
 */
export function startNewSession(
  dependencies: NewSessionDependencies,
  environmentPath: AbsolutePath,
  input: StartInput,
  owner: Page,
  progress: (phase: StartPhase) => void = () => {},
  viaTerminal?: RunInTerminal,
  worktree?: WorktreeRequest,
  output: (text: string) => void = () => {},
  signal?: AbortSignal,
  copyNote: (note: CopyNote) => void = () => {}
): Promise<StartSessionResult> {
  // Vor dem ersten `await`: Anhängen in der Umgebung und am Ort des Worktrees wartet ab jetzt.
  const done = dependencies.terminals.beginStart(
    owner,
    environmentPath,
    pathPlatformFor(dependencies.platform.id),
    startFolders(dependencies.worktrees, environmentPath, worktree)
  )
  const notes: StartNotes = {}
  const report = { progress, output, signal, copyNote, hold: done.hold }
  const place = () => placeWithWorktree(dependencies, environmentPath, worktree, report, notes)
  return start(dependencies, input, progress, viaTerminal, place).then(
    ({ sessionId, attachId }): StartSessionResult => {
      done({ id: sessionId, attachId })
      return { ok: true, sessionId }
    },
    (error: unknown): StartSessionResult => {
      // Auch bei der Frage nach den Befehlen: Der Start endet, nichts wartet auf die Antwort.
      done()
      return {
        ok: false,
        failure: failureOf(error),
        ...(notes.created !== undefined && { worktree: notes.created }),
        ...(notes.approval !== undefined && { setup: notes.approval }),
        ...(notes.origins !== undefined && { setupOrigins: notes.origins }),
        ...(notes.incomplete !== undefined && { incomplete: notes.incomplete }),
        ...(notes.gitMessage !== undefined && { gitMessage: notes.gitMessage })
      }
    }
  )
}
