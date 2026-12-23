import { waitForEvent, waitForReply } from './wait'
import { createInboxDispatch } from './dispatch'
import { createInboxScanner, scanProfiles, type InboxScan } from './scan'
import {
  admitted,
  requiredProfiles,
  authenticate,
  fresh,
  invalid,
  unavailable,
  missing,
  register,
  unauthorized,
  type McpParts,
  type Peer,
  type Session
} from './mcp-scope'
import { parseCall, type ToolCall } from './mcp-tools'
import { publish } from './mcp-write'
import { read, status } from './mcp-read'
import { activeClaims, type InboxClaimRow } from './claim-ledger'
import { INBOX_TOOL_REASONS } from '../../shared/agent-inbox/reasons'

type Request = Extract<ToolCall, { name: 'acknowledge' | 'claim_delivery' }>
type Dispatcher = ReturnType<typeof createInboxDispatch>
const reasons: readonly string[] = INBOX_TOOL_REASONS

function refusal(reason: string) {
  if (reasons.includes(reason)) return { reason }
  if (['invalid-recipients', 'unsafe-reference', 'invalid-fields', 'too-large'].includes(reason)) return invalid
  if (reason === 'changed') return unauthorized
  if (reason === 'archived') return { reason: 'conflict' }
  return unavailable
}

async function claim(session: Session, request: Request, eligible: InboxClaimRow[]) {
  const { actor, parts, peer } = session
  const { delivery_id, idempotency_key } = request.arguments
  const live = async () => {
    const current = await fresh(session)
    return current?.permits('claim') === true
  }
  if (!(await live())) return unauthorized
  if (!eligible.some((row) => row.deliveryId === delivery_id && row.recipient === actor)) return missing
  const common = { deliveryId: delivery_id, actor, holder: peer.principalId, idempotencyKey: idempotency_key }
  const result =
    request.name === 'claim_delivery'
      ? await parts.claims.reserve(
          peer.context,
          {
            ...common,
            via: 'mailbox',
            expectedRevision: request.arguments.expected_revision,
            leaseMs: request.arguments.lease_ms
          },
          live
        )
      : await parts.claims.acknowledge(
          peer.context,
          {
            ...common,
            claimId: request.arguments.claim_id,
            phase: request.arguments.phase,
            leaseMs: request.arguments.lease_ms,
            resultId: request.arguments.result_id
          },
          live
        )
  if ('reason' in result) return result
  return { value: { ...status(result.value), claim_id: result.value.claimId } }
}

function inboxInfo(session: Session) {
  const { parts, peer } = session
  return {
    value: {
      version: 2,
      environment: peer.id,
      actor: session.actor,
      capabilities: session.grant.requested.capabilities ?? [],
      rights: session.grant.requested.rights.filter((r) => session.permits(r)),
      kinds: ['message', 'question', 'decision_request', 'assignment', 'handoff', 'response', 'decision', 'status'],
      dispatcher: parts.desktop ? 'desktop' : 'offline'
    }
  }
}

async function execute(
  session: Session,
  request: Exclude<ToolCall, { name: 'register_agent' | 'wait_for_reply' }>,
  dispatch: Dispatcher
) {
  switch (request.name) {
    case 'get_inbox_info':
      return inboxInfo(session)
    case 'send_message':
    case 'reply':
    case 'ask_human':
    case 'delegate':
      return publish(session, request)
    case 'list_threads':
      return read(session, request, [])
    case 'list_agents':
      return directory(session, request)
    case 'read_thread':
      return withClaims(session, request)
    case 'acknowledge':
    case 'claim_delivery':
    case 'delivery_status':
    case 'list_messages':
      return deliver(session, request, dispatch)
  }
}

async function directory(session: Session, request: Extract<ToolCall, { name: 'list_agents' }>) {
  const { parts, peer } = session
  const records = await parts.coordinator.inspectJournal?.('claims', peer.root)
  if (!records || 'reason' in records) return unavailable
  const current = activeClaims(records.value, peer, Date.now())
  return 'reason' in current ? current : read(session, request, current.value)
}

type DeliveryQuery = Extract<ToolCall, { name: 'list_messages' | 'delivery_status' }>

async function withClaims(session: Session, request: DeliveryQuery | Extract<ToolCall, { name: 'read_thread' }>) {
  const rows = await session.parts.claims.list(session.peer.context)
  return 'reason' in rows ? rows : read(session, request, rows.value)
}

async function deliver(session: Session, request: Request | DeliveryQuery, dispatch: Dispatcher) {
  const eligible = await dispatch.offer(session.peer.context)
  if ('reason' in eligible) return eligible
  if (request.name === 'claim_delivery' || request.name === 'acknowledge')
    return claim(session, request, eligible.value)
  return withClaims(session, request)
}

async function inventory(parts: McpParts, peer: Peer, request: ToolCall) {
  let only: string[] | undefined
  if (request.name !== 'register_agent' && request.name !== 'get_inbox_info') {
    const grant = admitted(parts, peer)
    if ('reason' in grant) return grant
    if (request.name === 'send_message') only = requiredProfiles(grant.value)
  }
  const profilesOnly = [
    'get_inbox_info',
    'list_agents',
    'register_agent',
    'claim_delivery',
    'acknowledge',
    'send_message'
  ].includes(request.name)
  return profilesOnly
    ? (await scanProfiles(parts.files, peer.root, only)).scan.result
    : await createInboxScanner(parts.files, peer.root)()
}

async function initialInventory(parts: McpParts, peer: Peer, request: ToolCall, started: number) {
  if (request.name !== 'wait_for_reply') return inventory(parts, peer, request)
  const grant = admitted(parts, peer)
  if ('reason' in grant) return grant
  const deadline = Math.min(
    started + request.arguments.timeout_ms,
    grant.value.requested.until ?? Number.MAX_SAFE_INTEGER
  )
  return waitForEvent(
    deadline - Date.now(),
    peer.signal,
    () => () => {},
    () => inventory(parts, peer, request)
  )
}

export function createInboxMcp(parts: McpParts) {
  const dispatch = createInboxDispatch(parts.coordinator, parts.claims, parts.access, parts.files)
  async function authorized(
    peer: Peer,
    scan: InboxScan,
    request: Exclude<ToolCall, { name: 'register_agent' }>,
    started: number
  ) {
    const current = authenticate(parts, peer, scan)
    if ('reason' in current) {
      if (request.name === 'get_inbox_info' && current.reason === 'unauthorized')
        return { value: { version: 2, registration_required: true } }
      return current
    }
    if (request.name === 'wait_for_reply') return await waitForReply(current.value, request.arguments, started)
    const result = await execute(current.value, request, dispatch)
    return 'reason' in result ? refusal(result.reason) : result
  }

  async function handle(peer: Peer, input: unknown) {
    try {
      const started = Date.now()
      const request = parseCall(input)
      if (!request) return invalid
      if (request.name === 'get_inbox_info' && request.arguments.versions && !request.arguments.versions.includes(2))
        return { reason: 'unsupported_version' }
      if (peer.managed) return parts.managed ? await parts.managed.handle(peer, request) : unauthorized
      const scan = await initialInventory(parts, peer, request, started)
      if ('reason' in scan) return scan
      if (!scan.complete) return unavailable
      if (request.name === 'register_agent') return await register(parts, peer, scan, request.arguments)
      return await authorized(peer, scan, request, started)
    } catch {
      return unavailable
    }
  }
  return { handle }
}
