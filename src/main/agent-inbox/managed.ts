import type { IssueInboxTurn } from '../ports/inbox-host'
import type { SessionId } from '../../shared/brands'
import { managedInboxTools, type TurnInput } from '../../shared/agent-provider'
import type { DeliveryRecord } from './delivery-journal'
import type { TurnOutcome } from './delivery-turn'
import { createInboxScanner, scanProfiles } from './scan'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import { unauthorized, unavailable, type McpParts, type Peer } from './mcp-scope'
import type { ArgumentsOf, ToolCall } from './mcp-tools'
import { read } from './mcp-read'

interface Parts extends McpParts {
  issue: IssueInboxTurn
  lease: <T>(id: SessionId, work: () => Promise<T>) => Promise<T | undefined>
}
type Run = {
  input: TurnInput
  row: DeliveryRecord
  profile: AgentProfile
  live: () => boolean
  signal: AbortSignal
}
type Start = (input: TurnInput) => Promise<TurnOutcome>
const denied = { reason: 'unauthorized' } as const
const refused = { reason: 'permission-required' } as const

function active(run: Run) {
  return !run.signal.aborted && Date.now() < run.input.deadline && run.live()
}

function matches(run: Run, peer: Peer) {
  const { row, input } = run
  return row.managed?.inboxId === peer.id && peer.root === input.cwd && peer.checkout === row.managed.checkout
}

async function authorized(parts: Parts, run: Run, peer: Peer) {
  const { row, input } = run
  if (!matches(run, peer) || !active(run)) return false
  const policy = parts.access.classifyFile(peer.id)
  if ('reason' in policy) return false
  if (
    row.managed?.origin !== 'verified' &&
    (policy.value === 'verified' || (!row.approved && policy.value !== 'trusted'))
  )
    return false
  const { scan } = await scanProfiles(parts.files, peer.root)
  const profile = scan.result.profiles.find((candidate) => candidate.id === row.recipient)
  if (
    !scan.result.complete ||
    !profile ||
    !(await parts.access.roles.allowed(peer.id, peer.root, profile)) ||
    parts.files.hash.sha256OfText(JSON.stringify(profile)) !== row.managed?.profileHash
  )
    return false
  if (!(await parts.claims.owns(peer, 'agent:' + row.recipient, undefined, input.runId, row.messageId))) return false
  return active(run)
}

async function announce(parts: Parts, run: Run, peer: Peer, args: ArgumentsOf<'send_message'>) {
  const { input, row, profile } = run
  if (
    args.thread_id !== input.threadId ||
    args.kind !== 'status' ||
    args.expects_response ||
    args.title ||
    args.references.length ||
    args.context
  )
    return unauthorized
  if (args.to.some((target) => !profile.allowedTargets.includes(target))) return unauthorized
  const sent = await parts.coordinator.publish(
    peer.context,
    {
      inboxId: peer.id,
      executionId: input.runId,
      actor: 'agent:' + row.recipient,
      threadId: input.threadId,
      kind: 'status',
      body: args.body,
      to: args.to,
      expectsResponse: false,
      replyTo: row.messageId,
      correlationId: row.correlationId,
      idempotencyKey: parts.files.hash.sha256OfText(JSON.stringify([input.runId, args.idempotency_key])),
      references: []
    },
    () => authorized(parts, run, peer)
  )
  if ('reason' in sent) return sent.reason === 'conflict' ? sent : unavailable
  return { value: { thread_id: sent.threadId, message_id: sent.messageId, published: true, deliveries: [] } }
}

export function createManagedInbox(parts: Parts) {
  const runs = new Map<string, Run>()
  async function launch(run: Run, start: Start): Promise<TurnOutcome> {
    const { row, input } = run
    if (
      !row.managed ||
      row.runId !== input.runId ||
      row.recipient !== input.agentId ||
      row.threadId !== input.threadId ||
      row.id !== input.deliveryId ||
      input.session.kind !== 'new' ||
      !active(run)
    )
      return refused
    const lease = await parts.issue(row.managed.inboxId, input.deadline)
    if ('reason' in lease) return refused
    const { principalId, handle, revoke } = lease.value
    try {
      const root = await parts.coordinator.resolve(input.cwd)
      if (
        'reason' in root ||
        !(await authorized(parts, run, { ...root.value, principalId, connectionId: input.runId }))
      )
        return denied
      runs.set(principalId, run)
      return await start({ ...input, managedMcp: { handle } })
    } finally {
      runs.delete(principalId)
      await revoke()
    }
  }

  async function execute(run: Run, start: Start): Promise<TurnOutcome> {
    try {
      return (await parts.lease(run.input.session.id, () => launch(run, start))) ?? refused
    } catch {
      return { reason: 'unclear' }
    }
  }

  async function handle(peer: Peer, request: ToolCall) {
    const run = runs.get(peer.principalId)
    if (!run || !managedInboxTools.some((name) => name === request.name) || !(await authorized(parts, run, peer)))
      return unauthorized
    const actor = 'agent:' + run.row.recipient
    const thread_id = run.row.threadId
    if (request.name === 'get_inbox_info')
      return { value: { version: 2, actor, thread_id, tools: managedInboxTools, expires_at: run.input.deadline } }
    if (request.name === 'send_message') return announce(parts, run, peer, request.arguments)
    if (request.name !== 'read_thread' && request.name !== 'list_agents') return unauthorized
    if (request.name === 'read_thread' && request.arguments.thread_id !== thread_id) return unauthorized
    const scan = await createInboxScanner(parts.files, peer.root)()
    if (!scan.complete || !active(run)) return unauthorized
    scan.threads = scan.threads.filter((t) => t.id === thread_id)
    return read(
      {
        parts,
        peer,
        actor,
        allowed: run.profile.allowedTargets,
        scan,
        generation: run.input.runId,
        permits: () => active(run)
      },
      request,
      []
    )
  }
  return { execute, handle }
}
export type ManagedInbox = ReturnType<typeof createManagedInbox>
