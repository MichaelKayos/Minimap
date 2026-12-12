import type { SessionId } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type {
  NativeConnection,
  NativeCapabilities,
  NativeOpen,
  NativeResume,
  NativeStart,
  NativeInterrupt,
  NativeAnswer
} from '../../shared/sessions/native-provider'
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import type { NativeReason } from '../../shared/sessions/native-values'

export type NativeReply<T> = { value: T } | Refused<NativeReason>
type Emit = (event: NativeEvent) => void
type Acknowledgement = Promise<NativeReply<true>>

/** Pro Gespräch genau eine Quelle. Erst das bestätigte Ereignis beendet einen Lauf. */
export interface NativeAgentProvider {
  readonly id: NativeSnapshot['providerId']
  connection(): Promise<NativeConnection>
  signIn(): Promise<NativeConnection>
  cancelSignIn(): Promise<NativeConnection>
  signOut(): Promise<NativeConnection>
  skills?(sessionId: SessionId): Promise<NativeReply<string[]>>
  capabilities(): Promise<NativeReply<NativeCapabilities>>
  open(input: NativeOpen, emit: Emit): Promise<NativeReply<NativeSnapshot>>
  /** Nur zum Nachweis des noch lebenden Laufs. Sendet keinen neuen Auftrag. */
  recover?(state: Extract<NativeSnapshot, { phase: 'active' }>, emit: Emit): Promise<NativeReply<NativeSnapshot>>
  resume(input: NativeResume, emit: Emit): Promise<NativeReply<NativeSnapshot>>
  start(input: NativeStart): Acknowledgement
  interrupt(input: NativeInterrupt): Acknowledgement
  answer(input: NativeAnswer): Acknowledgement
  close(sessionId: SessionId): Acknowledgement
}
