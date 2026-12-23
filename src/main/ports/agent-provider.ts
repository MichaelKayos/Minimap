import type { ProviderAuthStatus, TurnEvent, TurnInput } from '../../shared/agent-provider'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import type { Failure } from '../../shared/failure'
import type { Refused } from '../../shared/file-problem'
import type { HistoryEntry } from '../../shared/session'
import type { AttachId, ListedAgent, ShellResult, StartInput } from '../../shared/sessions/provider-io'
import type { LocatedSession, SessionMetadata, TranscriptIndex } from './agent-session-data'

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
}

/** Eine im Hintergrund gestartete Session. */
export interface Backgrounded {
  attachId: AttachId
  /** stderr und stdout ohne Steuerzeichen, für Meldungen. */
  output: string
}

export interface SessionListingOptions {
  includeStopped?: boolean
  onUnreadable?: (count: number) => void
}

/**
 * Einen Zug im Hintergrund anhalten und mit einer Antwort fortsetzen (Claude: `claude stop`, `--bg --resume`). Die
 * Inbox nutzt es für Antworten auf Fragen ihrer Agenten.
 */
/** `too-large`: Die Antwort an die Session ist über ihrer Grenze; gesendet wurde nichts (cli-aufrufe/20, Q25). */
type BackgroundTurnFailure = 'unavailable' | 'failed' | 'unclear' | 'too-large'
export type BackgroundTurnResult<T> = { value: T } | Refused<BackgroundTurnFailure>

export interface BackgroundTurnControl {
  stop(attachId: AttachId, cwd: string): Promise<BackgroundTurnResult<true>>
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
  /** `copy`: Die Session lief schon und die CLI hat stattdessen eine Kopie gestartet. */
  resumeInBackground(
    sessionId: SessionId,
    cwd: string,
    env?: SessionEnv
  ): Promise<SessionResult<Backgrounded & { copy: boolean }>>
  /** `cwd`: der Ordner, in dem die PTY anhängt; Umgebung für Vorlagenvariablen in den Zusätzen (cli-aufrufe/35, Q26). */
  attach(attachId: AttachId, cwd?: string): SessionResult<TerminalCommand>
  stop(attachId: AttachId): Promise<SessionResult<ShellResult>>
  remove(attachId: AttachId): Promise<SessionResult<ShellResult>>
  listSessions(): Promise<SessionResult<LocatedSession[]>>
  historyOf(
    index: Pick<TranscriptIndex, 'historyOf'>,
    ...args: Parameters<TranscriptIndex['historyOf']>
  ): Promise<SessionResult<HistoryEntry[]>>
  /** Die bestehenden Statusproben ohne Modellaufruf. */
  probes: {
    probeList(): Promise<ShellResult>
    probeAttach(): Promise<ShellResult>
    version(): Promise<string | undefined>
  }
  /** Metadaten und Beobachter der langlebigen Sessions. */
  metadata: SessionMetadata
}

export interface AgentTurns {
  /** Genau ein abschließendes Ereignis, auch wenn der Aufrufer den Turn abbricht. */
  startTurn(input: TurnInput, signal: AbortSignal): AsyncIterable<TurnEvent>
}

export interface AgentProvider {
  readonly id: string
  readonly sessions?: AgentSessions
  readonly turns?: AgentTurns
  authStatus(): Promise<ProviderAuthStatus>
}
