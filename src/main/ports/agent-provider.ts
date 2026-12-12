import type { ProviderAuthStatus, TurnEvent, TurnInput } from '../../shared/agent-provider'
import type { SessionId } from '../../shared/brands'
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

type InboxBackgroundFailure = 'unavailable' | 'failed' | 'unclear'
export type InboxBackgroundResult<T> = { value: T } | Refused<InboxBackgroundFailure>

export interface InboxBackgroundControl {
  stop(attachId: AttachId, cwd: string): Promise<InboxBackgroundResult<true>>
  resume(
    sessionId: SessionId,
    attachId: AttachId,
    cwd: string,
    answer: string,
    stillStopped: () => Promise<boolean>
  ): Promise<InboxBackgroundResult<{ attachId: AttachId; copy: boolean }>>
}

export interface AgentSessions {
  readonly inboxBackground?: InboxBackgroundControl
  listAgents(options?: SessionListingOptions): Promise<SessionResult<ListedAgent[]>>
  startInBackground(input: StartInput, cwd: string, env?: SessionEnv): Promise<SessionResult<Backgrounded>>
  resumeInBackground(
    sessionId: SessionId,
    cwd: string,
    env?: SessionEnv
  ): Promise<SessionResult<Backgrounded & { copy: boolean }>>
  attach(attachId: AttachId): SessionResult<TerminalCommand>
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
