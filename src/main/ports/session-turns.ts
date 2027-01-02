import type { HistoryPage, HistoryQuery } from '../../shared/sessions/provider-history'
import type { SessionList } from '../../shared/session'
import type { NativeReason } from '../../shared/sessions/native-reason'
import type { NativeFolders } from './native-folders'
import type { SkillCatalog } from './native-agent-provider'
import type { InferOutput } from 'valibot'
import type { AbsolutePath, EntryPath, SessionId } from '../../shared/brands'
import type { conversation, NativeDraft } from '../../shared/contract/native'
import type { NativeEvent, NativeSnapshot } from '../../shared/sessions/native-session'
import type {
  NativeAnswer,
  NativeCapabilities,
  NativeInterrupt,
  NativeSteer
} from '../../shared/sessions/native-provider'
import type { NativeAgentProvider, NativeReply } from './native-agent-provider'
import type { Disposable } from './disposable'
import type { EnvironmentFiles } from './environment-files'

type Conversation = InferOutput<typeof conversation>
type Provider = NativeSnapshot['providerId']
/** Der Dienst bestätigt den Start, bevor die Terminalverwaltung einen Prozess übernimmt. */
export type PrepareTerminal = (input: {
  starter?: import('./starter-access').StarterOrigin | undefined
  direct: boolean
  place: import('../../shared/sessions/session-record').SessionRecord['place']
  provider: string
  account?: string | undefined
  handle?: SessionId
  request?: string | undefined
}) =>
  | { reason: 'storage' | 'busy' }
  | {
      id: SessionId
      accepted(attachId?: string): void
      confirm(handle: SessionId): boolean
      failed(uncertain?: boolean): void
    }
export interface WindowStart {
  provider: Provider
  run(root: AbsolutePath, signal: AbortSignal): Promise<NativeReply<Conversation>>
  reply?: NativeReply<Conversation>
}
export interface WindowTurn {
  draft: NativeDraft
  run(signal: AbortSignal): Promise<NativeReply<Conversation>>
  reply?: NativeReply<Conversation>
}

interface TurnSession {
  readonly entry: { conversation: Conversation }
  readonly snapshot: NativeSnapshot
  steer(input: NativeSteer): Promise<NativeReply<true>>
  interrupt(input: NativeInterrupt, by: string): Promise<NativeReply<true>>
  answer(input: NativeAnswer, allowed: () => boolean): Promise<NativeReply<true>>
  replay(after: number): Conversation | { events: NativeEvent[] }
  subscribe(listener: (event: NativeEvent) => void, reset?: (state: NativeSnapshot) => void): Disposable
}

/** Nur die Befehle und Leserechte, die der Katalog am Session-Kern benötigt. */
export interface SessionTurns {
  overview: {
    list(root: AbsolutePath): SessionList
    follow(root: AbsolutePath, listener: (list: SessionList) => void): Disposable
  }
  list(root: AbsolutePath): NativeReply<NativeSnapshot[]>
  discover(root: AbsolutePath, id: SessionId, query: HistoryQuery): Promise<NativeReply<HistoryPage>>
  canProbe(root: AbsolutePath, id: Provider): boolean
  refusal(root: AbsolutePath, id: Provider): { reason: NativeReason }
  folders: NativeFolders['list']
  folderSkills(root: AbsolutePath, id: Provider): Promise<SkillCatalog>
  folderFiles(root: AbsolutePath, id: Provider): Promise<NativeReply<EntryPath[]>>
  find(root: AbsolutePath, id: SessionId): NativeReply<TurnSession>
  providerFor(id: Provider): NativeAgentProvider | undefined
  permittedOptions(root: AbsolutePath, id: Provider, caps: NativeCapabilities): NativeCapabilities
  availableDecisions(
    state: NativeSnapshot,
    pending: Extract<NativeSnapshot, { phase: 'active' }>['pending'][number]
  ): NativeAnswer['decision'][]
  fileContent(
    cwd: AbsolutePath,
    files: Pick<EnvironmentFiles, 'readText'> | undefined,
    ref: { kind: 'file'; entry: EntryPath }
  ): Promise<NativeReply<string>>
  sendTurn(
    root: AbsolutePath,
    draft: NativeDraft,
    options: {
      current(): boolean
      by: string
      attended: boolean
      profileSource?: 'device' | 'preserve'
      checkReferences(): Promise<boolean>
    }
  ): Promise<NativeReply<Conversation>>
}
