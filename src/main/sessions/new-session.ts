/**
 * Baustein „Neue Session“: startet mit `claude --bg` eine
 * Session im Hintergrund. Angehängt wird danach wie an jede andere.
 */
import type { Disposable } from '../ports/disposable'
import { reserveSessionFolder, type SessionFolderUse } from './session-folder'
import { DEFAULT_PROVIDER_ID, type AgentProviderId } from '../../shared/agent-provider'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { ExtensionToolsStart } from '../../shared/extension-tools/tools'
import { extensionToolsFor } from './start-tools'
import type { DirectTerminalSessions } from '../ports/agent-provider'
import { Failed, failureOf, type Failure } from '../../shared/failure'
import { messages } from '../../shared/i18n/current'
import type { StartSessionResult } from '../../shared/session'
import type { CopyNote, StartPhase } from '../../shared/session-progress'
import { timeOperation } from '../../shared/util/timing'
import { pathPlatformFor, sameFolder } from '../../shared/path-containment'
import { worktreeEnvironment, type AgentWorktree } from '../../shared/git/worktree-agent'
import {
  preparationCancelled,
  type NewWorktreeFailure,
  type PrepareResult,
  type TicketCopy
} from '../../shared/git/worktree-preparation'
import type { SetupOrigin } from '../../shared/git/worktree-setup'
import { gitFolder } from '../../shared/git/worktrees'
import type { WorktreeRequest } from '../../shared/new-session'
import { launch } from './launch-background'
import { launchDirect, prepareStartInput, type DirectStartOutcome } from './direct-start'
import { backgroundWriter, type ManualWriter } from './background-writer'
import { resolveFolder } from '../environment'
import type { AttachId, ClaudeCli, ShellResult, StartInput } from '../ports/claude-cli'
import type { ClaudeData } from '../ports/claude-data'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { HostPlatform } from '../ports/host-platform'
import type { Terminals } from '../terminal'
import type { WindowConnection } from '../ports/connection'

export type { StartInput }

/** Was der Start von außen braucht. Kommt aus dem Zusammenbau (app/compose.ts). */
export interface NewSessionDependencies extends ManualWriter {
  literalPrompt?: boolean
  terminalAllowed?: (root: string, cwd?: string, model?: string, instanceId?: string) => boolean
  /** Bei verwalteten Starts unmittelbar vor dem CLI-Aufruf erneut prüfen. */
  canLaunch?: () => Promise<boolean>
  /** Direkter PTY-Start für Anbieter ohne Hintergrund-Attach. */
  directTerminalFor?: ((providerId?: AgentProviderId) => DirectTerminalSessions | undefined) | undefined
  /** Erzeugt eine eindeutige Session-ID für direkte PTY-Starts (Standard: UUID). */
  createSessionId?: (() => SessionId) | undefined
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
  worktrees: SessionFolderUse & {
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
        permitted?: ((folder: string) => boolean) | undefined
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
  /**
   * Das Studio-Werkzeug (design-studio/24): Für einen Start aus dem Studio die
   * Datei für `--mcp-config`, danach `bind` mit der Session oder `cancel`.
   * Fehlt es oder gibt es nichts, bleibt die Session auf dem Dateiweg.
   */
  studioTool?:
    | {
        start(
          environment: AbsolutePath,
          root: AbsolutePath
        ): Promise<{ config: string; bind(session: SessionId): void; cancel(): void } | undefined>
      }
    | undefined
  /**
   * Der Werkzeugsatz „extensions“ (erweiterungen/17): Nur ein Start mit `extension` (Vorlage „Neue Erweiterung“ oder
   * Freigabe des Nutzers) bekommt die Datei für `--mcp-config`; jede andere Session bleibt ohne den Server.
   */
  extensionTools?: ExtensionToolsStart | undefined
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
) => Promise<ShellResult & { failure?: Failure }>

/** Die Meldung einer gescheiterten Vorbereitung, als Text der Oberfläche. */
function preparationMessage(result: Exclude<PrepareResult, { ok: true } | { approval: string[] }>): string {
  const text = messages().failures.newSession
  if ('denied' in result) return messages().failures.common.executionDenied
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
  folderUse?: Disposable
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
    notes.folderUse = await reserveSessionFolder(worktrees, worktree.path)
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
      ...(report.permitted && { permitted: report.permitted }),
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
  permitted?: ((folder: string) => boolean) | undefined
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
  if (report.permitted && !report.permitted(path))
    throw new Failed('invalid-input', messages().failures.common.executionDenied)
  const preparation = preparationOf(worktree)
  if (preparation) await prepare(dependencies, environmentPath, place, report, preparation.approved, notes)
  // Erst danach abgebrochen: `claude` startet nicht mehr.
  if (report.signal?.aborted) throw cancelledPreparation()
  return place
}

type StartedOutcome = { sessionId: SessionId; attachId: AttachId; cwd: AbsolutePath } | DirectStartOutcome

async function launchPrepared(
  dependencies: NewSessionDependencies,
  filled: StartInput,
  cwd: AbsolutePath,
  env: Readonly<Record<string, string>> | undefined,
  options: {
    /** Die Datei für `--mcp-config`: Studio (`mcpConfig`) oder „extensions“ (`extensionToolsConfig`). */
    tools?: Pick<StartInput, 'mcpConfig' | 'extensionToolsConfig'> | undefined
    progress: (phase: StartPhase) => void
    viaTerminal: RunInTerminal | undefined
    accepted?: ReturnType<typeof backgroundWriter>['accepted'] | undefined
  }
): Promise<StartedOutcome> {
  const direct = dependencies.directTerminalFor?.(filled.providerId)
  if (direct) return launchDirect(dependencies, direct, filled, cwd, env, options.progress)
  if (filled.providerId && filled.providerId !== DEFAULT_PROVIDER_ID)
    return { failure: { kind: 'invalid-input', message: messages().failures.common.executionDenied } }
  const launchInput = { ...filled, ...options.tools }
  return launch(dependencies, launchInput, cwd, env, {
    progress: options.progress,
    viaTerminal: options.viaTerminal,
    accepted: options.accepted
  })
}

async function start(
  dependencies: NewSessionDependencies,
  environmentPath: AbsolutePath,
  input: StartInput,
  progress: (phase: StartPhase) => void,
  viaTerminal: RunInTerminal | undefined,
  place: () => Promise<Place>
): Promise<StartedOutcome> {
  const { path: root, worktree } = await place()
  const cwd = await resolveFolder(dependencies.files, root, input.folder)
  if (!cwd) {
    return { failure: { kind: 'invalid-input', message: messages().failures.newSession.notAFolder(input.folder) } }
  }
  const allowed = () =>
    !dependencies.terminalAllowed || dependencies.terminalAllowed(environmentPath, cwd, input.model, input.providerId)
  const denied = () => ({
    failure: { kind: 'invalid-input' as const, message: messages().failures.common.executionDenied }
  })
  if (!allowed()) return denied()
  // Was der Agent über seinen Worktree erfährt: Platzhalter jeder Vorlage, ohne Worktree leer, und die Variablen.
  const env = worktree && worktreeEnvironment(worktree)
  const filled = prepareStartInput(input, worktree, dependencies.literalPrompt)
  // Aus dem Studio: das Werkzeug `report_result` nur bei diesem ersten Start (design-studio/24).
  const tool = input.studio ? await dependencies.studioTool?.start(environmentPath, root) : undefined
  // Baut die Session eine Erweiterung, bekommt sie den Werkzeugsatz „extensions“; nie zusammen mit dem Studio.
  const extensionToolsConfig = await extensionToolsFor(dependencies.extensionTools, environmentPath, input)
  let reservation: ReturnType<typeof backgroundWriter> | undefined
  let bound = false
  try {
    if (dependencies.reserveManual) {
      const lease = await dependencies.reserveManual(cwd)
      if (!lease) return { failure: { kind: 'busy', message: messages().nativeChat.writer.busy } }
      reservation = backgroundWriter(dependencies, cwd, lease)
      if (!allowed()) return denied()
    }
    const started = await launchPrepared(dependencies, filled, cwd, env, {
      tools: { mcpConfig: tool?.config, extensionToolsConfig },
      progress,
      viaTerminal,
      accepted: reservation?.accepted
    })
    if ('failure' in started) return started
    tool?.bind(started.sessionId)
    bound = true
    return started
  } finally {
    reservation?.dispose()
    if (!bound) tool?.cancel()
  }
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
  owner: WindowConnection,
  progress: (phase: StartPhase) => void = () => {},
  viaTerminal?: RunInTerminal,
  worktree?: WorktreeRequest,
  output: (text: string) => void = () => {},
  signal?: AbortSignal,
  copyNote: (note: CopyNote) => void = () => {}
): Promise<StartSessionResult> {
  const allowed = dependencies.terminalAllowed
  if (
    allowed &&
    !allowed(
      environmentPath,
      worktree?.kind === 'existing' ? worktree.path : environmentPath,
      input.model,
      input.providerId
    )
  )
    return Promise.resolve({
      ok: false,
      failure: { kind: 'invalid-input', message: messages().failures.common.executionDenied }
    })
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
  return start(dependencies, environmentPath, input, progress, viaTerminal, place)
    .finally(() => notes.folderUse?.dispose())
    .then(
      (result): StartSessionResult => {
        if ('failure' in result) {
          done()
          return startFailure(result.failure, notes)
        }
        const launchContext = { root: environmentPath, cwd: result.cwd, model: input.model }
        if ('directCommand' in result) {
          done({ id: result.sessionId, direct: true, directCommand: result.directCommand, launch: launchContext })
          return { ok: true, sessionId: result.sessionId }
        }
        done({ id: result.sessionId, attachId: result.attachId, launch: launchContext })
        return { ok: true, sessionId: result.sessionId }
      },
      (error: unknown): StartSessionResult => {
        // Auch bei der Frage nach den Befehlen: Der Start endet, nichts wartet auf die Antwort.
        done()
        return startFailure(failureOf(error), notes)
      }
    )
}

function startFailure(failure: Failure, notes: StartNotes): Extract<StartSessionResult, { ok: false }> {
  return {
    ok: false,
    failure,
    ...(notes.created !== undefined && { worktree: notes.created }),
    ...(notes.approval !== undefined && { setup: notes.approval }),
    ...(notes.origins !== undefined && { setupOrigins: notes.origins }),
    ...(notes.incomplete !== undefined && { incomplete: notes.incomplete }),
    ...(notes.gitMessage !== undefined && { gitMessage: notes.gitMessage })
  }
}

/** Verwendet dieselbe Reservierung und Vorbereitung, ohne eine CLI-Session anzulegen. */
export async function provisionChatWorktree(
  dependencies: NewSessionDependencies,
  root: AbsolutePath,
  worktree: Extract<WorktreeRequest, { kind: 'new' }>,
  page: WindowConnection,
  signal: AbortSignal,
  permitted: (folder: string) => boolean
) {
  const done = dependencies.terminals.beginStart(
    page,
    root,
    pathPlatformFor(dependencies.platform.id),
    startFolders(dependencies.worktrees, root, worktree)
  )
  const notes: StartNotes = {}
  const report: StartReport = {
    hold: done.hold,
    progress: () => {},
    output: () => {},
    copyNote: () => {},
    signal,
    permitted
  }
  try {
    const place = await placeWithWorktree(dependencies, root, worktree, report, notes)
    if (!permitted(place.path)) throw new Failed('invalid-input', messages().failures.common.executionDenied)
    return {
      ok: true as const,
      path: place.path,
      ...(notes.ticket?.copied === false ? { missingTicket: notes.ticket.path } : {})
    }
  } catch (error) {
    return startFailure(failureOf(error), notes)
  } finally {
    done()
  }
}
