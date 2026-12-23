import type { InboxPeer } from '../ports/inbox-host'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import type { InboxGrant, InboxRight } from '../../shared/agent-inbox/access'
import type { InboxChannel, InboxAccess, InboxRules } from './access'
import type { InboxRoot } from './inbox-root'
import type { InboxCoordinator } from './coordinator'
import type { InboxClaims } from './claims'
import { scanProfiles, type InboxScan } from './scan'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { InboxProfile } from '../ports/inbox-profile'
import type { ToolCall, ArgumentsOf } from './mcp-tools'

export type Peer = InboxRoot & InboxPeer
export interface McpParts {
  watcher?: import('../ports/file-watcher').FileWatcher
  coordinator: InboxCoordinator
  claims: InboxClaims
  access: InboxAccess
  files: EnvironmentFiles
  data: InboxProfile
  desktop?: boolean
  readDelivery?: import('./delivery-service').InboxDelivery['read']
  managed?: { handle(peer: Peer, request: ToolCall): Promise<unknown> } | undefined
}
export const unauthorized = { reason: 'unauthorized' } as const
export const invalid = { reason: 'invalid_input' } as const
export const unavailable = { reason: 'unavailable' } as const
export const missing = { reason: 'missing' } as const
const scope: readonly InboxRight[] = ['read', 'send', 'create', 'delegate', 'activate', 'claim', 'round', 'continue']
// Die Herkunft steht als Wort in der Liste der Verbindungen: `HTTP` für den MCP-Endpunkt der App (mcp-server/05),
// sonst `MCP` (stdio). Dieselbe Freigabe gilt für beide (ADR 0020, „Identität und Herkunft“).
const channelFor = (peer: Peer): InboxChannel => ({
  inboxId: peer.id,
  ...(peer.ephemeral ? {} : { principalId: peer.principalId }),
  connectionId: peer.connectionId,
  client: peer.origin === 'http' ? 'HTTP' : 'MCP',
  scope
})

function policy(profiles: AgentProfile[], actor: string): InboxRules {
  const profile = profiles.find((agent) => 'agent:' + agent.id === actor)
  if (!profile)
    return {
      provider: 'temporary',
      role: 'mailbox',
      rights: scope,
      targets: ['human:owner', ...profiles.map((agent) => 'agent:' + agent.id)]
    }
  return {
    provider: profile.provider,
    role: 'mailbox',
    rights: profile.provider === 'mailbox' ? scope : [],
    targets: profile.allowedTargets
  }
}

export async function register(parts: McpParts, peer: Peer, scan: InboxScan, args: ArgumentsOf<'register_agent'>) {
  const actor = 'agent:' + (args.agent_id ?? 'temp-' + peer.principalId.slice(0, 20))
  const rules = policy(scan.profiles, actor)
  if (!args.rights.includes('read')) return invalid
  const duration = args.duration_ms ?? (rules.provider === 'temporary' ? 3600000 : undefined)
  const hash = parts.files.hash.sha256OfText
  const result = await parts.access.request(
    {
      ...channelFor(peer),
      context: peer.context,
      registration: { key: hash(args.idempotency_key), digest: hash(JSON.stringify(args)) }
    },
    {
      actor,
      name: args.name,
      rights: args.rights,
      targets: args.targets,
      capabilities: args.capabilities,
      until: duration ? Date.now() + duration : undefined
    },
    rules
  )
  if ('reason' in result) return result
  const { state, requested } = result.value
  return { value: { actor: requested.actor, state, expires_at: requested.until ?? null } }
}

function session(parts: McpParts, peer: Peer, scan: InboxScan, grant: InboxGrant) {
  const channel = channelFor(peer)
  const { actor, targets } = grant.requested
  const rules = policy(scan.profiles, actor)
  const allowed = targets.filter((t) => rules.targets.includes(t))
  function permits(right: InboxRight | readonly InboxRight[], to: readonly string[] = []) {
    const check = parts.access.authorize(channel, grant.generation, rules, right, to)
    return 'value' in check && check.value === actor
  }
  return { peer, scan, actor, allowed, permits, grant, parts, generation: grant.generation }
}
export type Session = ReturnType<typeof session>

export function admitted(parts: McpParts, peer: Peer) {
  const access = parts.access.identity(channelFor(peer))
  if ('reason' in access) return access
  if (access.value.state === 'revoked') return { reason: 'revoked' } as const
  if (access.value.state === 'expired') return { reason: 'expired' } as const
  if (access.value.state !== 'approved') return unauthorized
  return access
}

export function authenticate(parts: McpParts, peer: Peer, scan: InboxScan) {
  const access = admitted(parts, peer)
  if ('reason' in access) return access
  const current = session(parts, peer, scan, access.value)
  return current.permits('read') ? { value: current } : unauthorized
}

// Das eigene Profil kann die Berechtigung entziehen. Temporäre Akteure brauchen
// zusätzlich alle freigegebenen Adressaten für die Schnittmenge.
export function requiredProfiles(grant: InboxGrant) {
  const { actor, provider, targets } = grant.requested
  return provider === 'temporary' ? [actor, ...targets] : [actor]
}

export async function fresh(session: Session) {
  const { parts, peer, grant } = session
  const { scan } = await scanProfiles(parts.files, peer.root, requiredProfiles(grant))
  if (!scan.result.complete) return
  const current = authenticate(parts, peer, scan.result)
  if ('value' in current && current.value.grant.generation === grant.generation) return current.value
}
