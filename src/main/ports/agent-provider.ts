import type { RunProvider } from '../../shared/agent-api/caller'
import type { ProviderAuthStatus, TurnEvent, TurnInput } from '../../shared/agent-provider'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { CallRefusal, SessionRefusal } from '../../shared/cli-calls/types'
import type { Failure } from '../../shared/failure'
import type { Refused } from '../../shared/file-problem'
import type { AttachId, ListedAgent, ShellResult, StartInput } from '../../shared/sessions/provider-io'
import type { PreparedCall, StartCheck } from './agent-cli'
import type { LocatedSession, SessionMetadata, TranscriptIndex, HistoryRead } from './agent-session-data'

export type SessionResult<T> = { ok: true; value: T } | { ok: false; failure: Failure }
type SessionEnv = Readonly<Record<string, string>>

export interface TerminalCommand {
  file: string
  args: string[]
  env: Record<string, string | undefined>
  /**
   * Startet der Befehl über die Login-Shell, gibt die Shell diese Marke aus, kurz
   * bevor der Provider beginnt; was davor kommt, sind ihre Startdateien. `null`:
   * Die Ausgabe beginnt direkt beim Provider. Den Filter dazu baut der Aufrufer
   * (`startFilter` in `src/shared/terminal/terminal-output.ts`).
   */
  startMarker: string | null
  /**
   * Der Anbieter des Laufs, wenn der Befehl den Server `minimap` mitgibt und das Token je Session aus der Umgebung
   * liest (Codex, agenten-zugriff/29): Dann bekommt das Terminal eines mit Lauf.
   */
  agentRun?: RunProvider
}

/** Eine im Hintergrund gestartete Session. */
export interface Backgrounded {
  attachId: AttachId
  /** stderr und stdout ohne Steuerzeichen, für Meldungen. */
  output: string
}

export interface SessionListingOptions {
  includeStopped?: boolean
  /** Hört die Zahl der nicht lesbaren Einträge, bei mehreren Konten je Konto; ohne `account` gehören sie dem ersten. */
  onUnreadable?: (count: number, account?: string) => void
  /**
   * Hört jedes Konto, dessen Liste sich nicht lesen ließ, während die übrigen antworteten (mehrere-konten/03). Ohne
   * Zuhörer scheitert dann die ganze Liste, damit niemand eine unvollständige für vollständig hält.
   */
  onUnreadAccount?: (account: string) => void
  /**
   * Hört je gescheitertem Konto, woran es lag, auch wenn alle scheiterten (agenten-zugriff/68). Erklärt nur; ob eine
   * unvollständige Liste gilt, entscheidet `onUnreadAccount`.
   */
  onAccountFailure?: (account: string, failure: Failure) => void
}

/**
 * Einen Zug im Hintergrund anhalten und mit einer Antwort fortsetzen (Claude: `claude stop`, `--bg --resume`). Die
 * Inbox nutzt es für Antworten auf Fragen ihrer Agenten.
 */
/**
 * Ein Grund aus `CallRefusal` heißt, es lief kein Prozess: Die Antwort ist über ihrer Grenze (`too-large`, Q25) oder der
 * Startdienst hält an (cli-aufrufe/53).
 */
type BackgroundTurnFailure = 'unavailable' | 'failed' | 'unclear' | CallRefusal | SessionRefusal
export type BackgroundTurnResult<T> = { value: T } | Refused<BackgroundTurnFailure>

export interface BackgroundTurnControl {
  /**
   * Ob sich die Session nach einem Halt fortsetzen ließe (agent-inbox/62), aus ihren gespeicherten Startoptionen und
   * ohne Prozess. Vor jedem `stop` gefragt: Sonst bliebe sie angehalten stehen.
   */
  resumable(sessionId: SessionId, attachId: AttachId, cwd: string): Promise<BackgroundTurnResult<true>>
  stop(attachId: AttachId, cwd: string): Promise<BackgroundTurnResult<true>>
  /** Startet nie einen Prozess, bevor `stillStopped` unmittelbar davor zustimmte. */
  resume(
    sessionId: SessionId,
    attachId: AttachId,
    cwd: string,
    answer: string,
    stillStopped: () => Promise<boolean>
  ): Promise<BackgroundTurnResult<{ attachId: AttachId; copy: boolean }>>
}

export interface DirectTerminalSessions {
  readonly instanceId?: string | undefined
  bind?(local: SessionId, conversation: SessionId): boolean
  startCommand(input: StartInput, cwd: AbsolutePath, env?: SessionEnv): Promise<SessionResult<TerminalCommand>>
  resumeCommand(sessionId: SessionId, cwd: string, env?: SessionEnv): Promise<SessionResult<TerminalCommand>>
  /** Merkt vor dem Start einer direkten PTY-Session die schon bekannten Session-IDs für `cwd`. */
  snapshotKnownIds?(cwd: string): Promise<ReadonlySet<SessionId>>
  /** Sucht nach dem Start einer direkten PTY-Session die neu entstandene Session-ID für `cwd`. */
  discoverStartedSession?(
    cwd: string,
    knownIds: ReadonlySet<SessionId>,
    prompt?: string,
    output?: string
  ): Promise<SessionId | undefined>
}

export interface AgentSessions {
  readonly backgroundTurns?: BackgroundTurnControl
  listAgents(options?: SessionListingOptions): Promise<SessionResult<ListedAgent[]>>
  /** `env` ergänzt die Variablen der Plattform um die des Worktrees. */
  startInBackground(input: StartInput, cwd: string, env?: SessionEnv): Promise<SessionResult<Backgrounded>>
  /**
   * `copy`: Die Session lief schon und die CLI hat stattdessen eine Kopie gestartet. Mit `prompt` arbeitet sie ohne
   * Nutzer weiter (workflows/84): nur mit ihren gespeicherten Optionen; ein eigenes Zusatzargument startet nichts.
   */
  resumeInBackground(
    sessionId: SessionId,
    cwd: string,
    env?: SessionEnv,
    prompt?: string
  ): Promise<SessionResult<Backgrounded & { copy: boolean }>>
  /** Der Befehl der PTY zum Anhängen, aus dem Aufruf, den die Route vorbereitet hat (`CliCalls.prepare`, `attachCall`). */
  attach(prepared: PreparedCall): SessionResult<TerminalCommand>
  /**
   * Wo und unter welcher ID die CLI eine Session kennt (mehrere-konten/03, 04): Damit bereitet die Route das Anhängen
   * mit dem Startdienst ihres Kontos vor (`CliCalls.forAccount`). Fehlt es, gibt es nur das eine Konto.
   */
  attachPlace?(attachId: AttachId): { account?: string; attachId: AttachId }
  /** Merkt das Konto einer Session, die über das Start-Terminal begann (mehrere-konten/04). */
  noteStarted?(attachId: AttachId, account: string | undefined): void
  /** Die Konten, deren Sessions in der letzten `listSessions` fehlen, weil ihr Ordner nicht lesbar war. */
  unreadAccounts?(): readonly string[]
  /** Unter welcher ID die App eine Session des Kontos führt; nur bei gleicher ID in zwei Ordnern eine andere (D5). */
  localId?(account: string, sessionId: SessionId): SessionId
  /** Erfüllt, sobald die Listen aller Konten einmal gelesen sind; erst dann nennt `localId` jede ID endgültig. */
  identified?(): Promise<void>
  /** Das Konto einer gelisteten Session von Claude (mehrere-konten/09); `undefined`: keine von Claude oder unbekannt. */
  accountOf?(sessionId: SessionId): string | undefined
  /**
   * Ob das Konto gegen einen Start spricht (mehrere-konten/04, `CliCalls.checkStart`): das Konto von `sessionId`, sonst
   * das genannte (`account`), ohne Angabe das erste.
   */
  checkStart?(start: StartCheck, sessionId?: SessionId): Promise<Failure | undefined>
  stop(attachId: AttachId, beforeRun?: () => undefined): Promise<SessionResult<ShellResult>>
  remove(attachId: AttachId): Promise<SessionResult<ShellResult>>
  listSessions(): Promise<SessionResult<LocatedSession[]>>
  historyOf(
    index: Pick<TranscriptIndex, 'historyOf'>,
    ...args: Parameters<TranscriptIndex['historyOf']>
  ): Promise<SessionResult<HistoryRead>>
  /** Die bestehenden Statusproben ohne Modellaufruf. */
  probes: {
    probeList(): Promise<ShellResult>
    probeAttach(): Promise<ShellResult>
    version(): Promise<string | undefined>
  }
  /** Metadaten und Beobachter der langlebigen Sessions. */
  metadata: SessionMetadata
}

/** Die Freigabe für einen unbeaufsichtigten Auftrag nach der Vorbereitung erneut prüfen. */
export type TurnGuard = () => Promise<boolean>

export interface AgentTurns {
  /** Genau ein abschließendes Ereignis, auch wenn der Aufrufer den Turn abbricht. */
  startTurn(input: TurnInput, signal: AbortSignal, mayStart?: TurnGuard): AsyncIterable<TurnEvent>
}

export interface AgentProvider {
  readonly id: string
  readonly sessions?: AgentSessions
  readonly turns?: AgentTurns
  authStatus(): Promise<ProviderAuthStatus>
}
