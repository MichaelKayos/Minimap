/**
 * Bindungen des lokalen MCP-Zugangs (Ticket 69): ihre Form, die Identität, die sie tragen, ihre
 * Sicht für die Oberfläche und das Aufräumen verwaister Freigaben. Das Gateway steht in
 * `mcp-access.ts`.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { McpBinding, McpBindingState } from '../../shared/work-contexts/mcp-access'
import type { Identity } from './sessions'
import type { WorkContexts } from './work-contexts'

export interface Binding {
  id: string
  environment: AbsolutePath
  /** Die Session; bei einem Start mit Zugang leer, bis der Start sie kennt (`bind`). */
  session: string
  instance: string
  cwd: string
  token: string
  state: McpBindingState
  created: number
  expiresAt: number
  /** Schon in Prüfung: Ein zweites Einlösen zählt als Wiederholung. */
  claimed: boolean
  /** Der Schlüssel der Datei für `--mcp-config`: fest je Session, seit ihrem Start mit Zugang. */
  key: string
  config?: string | undefined
  /** Der Inhalt der Datei ohne Token: Er bleibt stehen, damit eine Session mit diesem Pfad weiterläuft. */
  disarmed: string
  /** Bei einem Start mit Zugang: ob der Start die Session gebunden hat (`true`) oder abbrach. */
  started?: Promise<boolean> | undefined
  /** Die Sessionfreigaben, die über diese Bindung erteilt wurden. */
  grants: { context: string; grant: string }[]
}

export const FINAL: readonly McpBindingState[] = ['ended', 'revoked', 'expired']

/** Konten von Terminal-Bindungen beginnen so; keine native Identität trägt es. */
const MCP_ACCOUNT = 'mcp:'

/** Die Identität einer verbundenen Bindung; Instanz und Konto gleichen keiner nativen Bindung. */
export const identityOf = (binding: Binding): Identity => ({
  sessionId: binding.session,
  providerId: `mcp:${binding.instance}`,
  accountId: `${MCP_ACCOUNT}${binding.id}`
})

export const view = (binding: Binding): McpBinding => ({
  id: binding.id,
  session: binding.session,
  state: binding.state,
  created: binding.created,
  ...(binding.state === 'waiting' && binding.config ? { config: binding.config } : {})
})

type OrphanContexts = Pick<WorkContexts, 'as' | 'archive' | 'access' | 'revoke'>

/**
 * Widerruft Freigaben an Terminal-Identitäten, zu denen es keine Bindung mehr gibt: Bindungen leben
 * nur im Speicher, nach einem Absturz oder Neustart blieben ihre Freigaben sonst als aktiv stehen.
 */
export async function revokeOrphans(
  contexts: OrphanContexts,
  environment: AbsolutePath,
  live: (account: string) => boolean
): Promise<string[]> {
  const lists = await Promise.all([contexts.as({ kind: 'user' }).list(environment), contexts.archive(environment)])
  const ids = lists.flatMap((list) => ('value' in list ? list.value.map((item) => item.id) : []))
  const revoked = await Promise.all(ids.map((id) => revokeIn(contexts, environment, id, live)))
  // Die Stände, an denen eine Freigabe endete.
  return ids.filter((_, index) => revoked[index])
}

async function revokeIn(
  contexts: OrphanContexts,
  environment: AbsolutePath,
  id: string,
  live: (account: string) => boolean
): Promise<boolean> {
  const state = await contexts.access(environment, id)
  if (!('value' in state)) return false
  const orphans = state.value.grants.filter(
    (grant) => grant.revoked === undefined && grant.account.startsWith(MCP_ACCOUNT) && !live(grant.account)
  )
  await Promise.all(orphans.map((grant) => contexts.revoke(environment, id, grant.id)))
  return orphans.length > 0
}
