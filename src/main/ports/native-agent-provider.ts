import type { RuntimeReport } from '../../shared/sessions/native-runtime'
import type { SessionId } from '../../shared/brands'
import type { HistoryQuery, HistoryPage } from '../../shared/sessions/provider-history'
import type { Refused } from '../../shared/file-problem'
import type {
  NativeConnection,
  NativeCapabilities,
  NativeOpen,
  NativeResume,
  NativeStart,
  NativeInterrupt,
  NativeSteer,
  NativeAnswer
} from '../../shared/sessions/native-provider'
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeReason } from '../../shared/sessions/native-values'

export type NativeReply<T> = { value: T } | Refused<NativeReason>
export type SkillCatalog = NativeReply<string[]> & { versions?: { id: string; version: string }[] }
type Emit = (event: NativeEvent) => void
type Acknowledgement = Promise<NativeReply<true>>

/** Pro Gespräch genau eine Quelle. Erst das bestätigte Ereignis beendet einen Lauf. */
export interface NativeAgentProvider {
  /** Einmaliger Lauf ohne Projektordner und ohne eigene Werkzeuge. Kein Rückgriff auf start(). */
  review?(input: {
    sessionId: SessionId
    model: string
    prompt: string
    allowed: () => boolean
    signal: AbortSignal
  }): Promise<NativeReply<string>>
  quota?(): import('../../shared/provider-quota').QuotaWindow[]
  /** Ausschließlich über eine vorhandene Verbindung im isolierten Profil. */
  discover?(sessionId: SessionId, query: HistoryQuery, known: ReadonlySet<string>): Promise<NativeReply<HistoryPage>>
  readonly id: NativeSnapshot['providerId']
  inspectRuntime?(): Promise<RuntimeReport>
  connection(): Promise<NativeConnection>
  signIn(): Promise<NativeConnection>
  cancelSignIn(): Promise<NativeConnection>
  signOut(): Promise<NativeConnection>
  skills?(sessionId: SessionId): Promise<SkillCatalog>
  capabilities(sessionId?: SessionId): Promise<NativeReply<NativeCapabilities>>
  open(input: NativeOpen, emit: Emit): Promise<NativeReply<NativeSnapshot>>
  /** Nur zum Nachweis des noch lebenden Laufs. Sendet keinen neuen Auftrag. */
  recover?(state: Extract<NativeSnapshot, { phase: 'active' }>, emit: Emit): Promise<NativeReply<NativeSnapshot>>
  resume(input: NativeResume, emit: Emit): Promise<NativeReply<NativeSnapshot>>
  start(input: NativeStart): Acknowledgement
  steer?(input: NativeSteer): Acknowledgement
  interrupt(input: NativeInterrupt): Acknowledgement
  answer(input: NativeAnswer): Acknowledgement
  close(sessionId: SessionId): Acknowledgement
}
