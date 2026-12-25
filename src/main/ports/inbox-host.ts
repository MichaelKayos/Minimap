import type { Refused } from '../../shared/file-problem'
import type { AbsolutePath } from '../../shared/brands'
import type { JournalRefusal, OpenInboxJournal } from './inbox-journal'
import type { McpToolServer } from './mcp-endpoint'
import type { PathPlatform } from '../../shared/path-containment'

export type InboxFile = (...parts: string[]) => AbsolutePath
/**
 * Woher eine Verbindung kommt, wenn nicht über stdio: `http` für einen Client am MCP-Endpunkt der App
 * (mcp-server/05). Nur eine Angabe für die Liste der Verbindungen, keine Befugnis; der Absender bleibt an die lokal
 * genehmigte Verbindung gebunden (ADR 0020, „Identität und Herkunft“).
 */
export type InboxOrigin = 'http'
export type InboxIdentity = {
  managed?: boolean
  ephemeral?: boolean
  origin?: InboxOrigin
  publicKey: string
  sign: (challenge: string) => string
}
export type InboxPeer = {
  signal?: AbortSignal
  managed?: boolean
  ephemeral?: boolean
  origin?: InboxOrigin
  connectionId: string
  principalId: string
}
export type InboxHandler = (peer: InboxPeer, request: unknown) => Promise<unknown>
export type InboxConnection = { request: (input: unknown) => Promise<unknown>; close: () => void }
type InboxFailure = 'unavailable' | 'busy' | 'conflict' | 'unauthorized'
export type InboxResult<T> = { value: T } | Refused<InboxFailure>
export type InboxLease = {
  readonly owner: boolean
  stale?: () => Promise<boolean>
  connect: (identity?: InboxIdentity) => Promise<InboxResult<InboxConnection>>
  dispose: () => Promise<void>
}

export type InboxElection = { desktop: boolean; drain: () => Promise<void> }
export type JournalKind = 'delivery' | 'publication' | 'checkpoint' | 'claims'
export interface InboxHost {
  inspectJournal?(kind: JournalKind, root: AbsolutePath): Promise<{ value: string[] } | JournalRefusal>
  issueTurn?: IssueInboxTurn
  canonical(path: string): Promise<AbsolutePath | undefined>
  bind(context: AbsolutePath, root: AbsolutePath, git: boolean, confirmed: boolean): Promise<InboxResult<string>>
  elect(id: string, receive: InboxHandler, policy?: InboxElection): Promise<InboxResult<InboxLease>>
  /** `environment`: aus welcher Umgebung der Mensch dem mitgelieferten Agenten schrieb (`message-environments.ts`). */
  journal(kind: JournalKind | 'environment'): OpenInboxJournal
}

export type IssueInboxTurn = (
  inboxId: string,
  until: number
) => Promise<
  InboxResult<{
    handle: string
    principalId: string
    revoke: () => Promise<void>
  }>
>

/** Was die Inbox am MCP-Endpunkt braucht (mcp-server/05). */
export interface InboxHttpParts {
  /** Die Werkzeuge des Kerns (`inboxMcpTools`), dieselben wie über stdio. */
  tools: readonly { name: string; description: string; inputSchema: object }[]
  /** Die Ordner der offenen Umgebungen; für `X-Minimap-Folder` zählen sie, Ordner darin und ihre Worktrees (Q18). */
  environments(): readonly AbsolutePath[]
  platform: PathPlatform
  /** Eine Verbindung zum Koordinator der App (`InboxCoordinator.connect`). */
  connect(context: AbsolutePath, identity: InboxIdentity): Promise<InboxResult<InboxConnection>>
}
/** Der Server `/mcp/inbox`; `dispose` beendet alle seine Verbindungen zum Koordinator. */
export type InboxHttpServer = McpToolServer & { dispose(): void }
