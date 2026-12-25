import * as v from 'valibot'
import type { AbsolutePath } from '../../shared/brands'
import { INBOX_OWNER } from '../../shared/agent-inbox/questions'
import {
  jobCommand,
  jobSummary,
  type JobAction,
  type JobCommand,
  type JobDecision,
  type JobResult
} from '../../shared/agent-inbox/jobs'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { InboxClaims } from './claims'
import type { InboxCoordinator } from './coordinator'
import type { InboxClaimRow } from './claim-ledger'
import { bundledMessage } from './delivery-bundles'
import type { PublicationRequest } from './publication'
import { createInboxScanner, scanProfiles, type InboxScan } from './scan'
import { messagesFor } from '../../shared/i18n'

type Origin = { thread: InboxScan['threads'][number]; message: InboxScan['threads'][number]['messages'][number] }
/** Ein Auftrag mit allen Nachrichten, die in seinem Turn steckten; die führende zuletzt. */
type Order = { origin: Origin; messages: [...Origin['message'][], Origin['message']] }
type Target = Extract<JobAction, { kind: 'reassign' }>
const refused = { reason: 'unauthorized' } as const
const conflict = { reason: 'conflict' } as const
const unavailable = { reason: 'unavailable' } as const

function source(scan: InboxScan, row: InboxClaimRow): Origin | undefined {
  const thread = scan.threads.find((t) => t.id === row.threadId)
  if (!thread || thread.lifecycle !== 'open' || !thread.participants.includes(INBOX_OWNER)) return
  const message = thread.messages.find((m) => m.id === row.messageId)
  if (!message || message.fingerprint !== row.fingerprint || !message.to.includes(row.recipient)) return
  // Auch eine einfache Nachricht kann als Auftrag scheitern oder hängen, sobald sie eine Antwort erwartet.
  if (!row.claimId && !message.expectsResponse && !['assignment', 'handoff', 'question'].includes(message.kind)) return
  return { thread, message }
}

function newTarget({ message }: Origin, row: InboxClaimRow, target: string) {
  // Nur ein gescheiterter Versuch hat noch einen Anspruch. Derselbe Empfänger bekommt dafür einen neuen Auftrag.
  if (row.claimId && target === row.recipient) return true
  return !message.to.includes(target) && message.from !== target
}

function permitted(scan: Pick<InboxScan, 'profiles'>, origin: Origin, row: InboxClaimRow, action: JobAction) {
  if (action.kind !== 'reassign') return true
  if (!newTarget(origin, row, action.target)) return false
  const profile = scan.profiles.find((p) => 'agent:' + p.id === action.target)
  if (!profile || (profile.activation === 'disabled' && profile.provider !== 'mailbox')) return false
  if (origin.message.from === INBOX_OWNER) return true
  const sender = scan.profiles.find((p) => 'agent:' + p.id === origin.message.from)
  return !!sender?.allowedTargets.includes(action.target)
}

/** Die Entscheidung erfahren der Empfänger und alle, deren Nachricht im Auftrag steckt. */
function notification(
  inboxId: string,
  { origin, messages }: Order,
  recipient: string,
  decision: JobDecision
): PublicationRequest {
  const { thread, message } = origin
  const action = decision.action
  const target = action.kind === 'reassign' ? ' → ' + action.target : ''
  const title = messagesFor(decision.language).agentMessages.jobOutcome[action.kind]
  const to = [...new Set([recipient, ...messages.map(({ from }) => from)])].filter((person) => person !== INBOX_OWNER)
  return {
    inboxId,
    actor: INBOX_OWNER,
    idempotencyKey: decision.id + ':notice',
    threadId: thread.id,
    replyTo: message.id,
    correlationId: message.correlationId,
    to,
    kind: action.kind === 'ask' ? 'question' : 'status',
    expectsResponse: false,
    body: title + target + '\n\n' + action.note,
    references: message.references
  }
}

function replacement(
  inboxId: string,
  { origin: { thread, message }, messages }: Order,
  { id, action }: { id: string; action: Target }
): PublicationRequest {
  const order = bundledMessage(messages)
  const same = thread.participants.includes(action.target)
  const path = '.minimap/chats/' + thread.id + '/' + message.id + '.md'
  return {
    inboxId,
    actor: INBOX_OWNER,
    idempotencyKey: id + ':assignment',
    ...(same ? { threadId: thread.id, replyTo: message.id } : { title: thread.title }),
    correlationId: message.correlationId,
    context: message.context,
    to: [action.target],
    kind: 'assignment',
    expectsResponse: true,
    body: action.note + '\n\n' + order.body,
    references: [...order.references, { kind: 'artifact', path }]
  }
}

/** Der ganze Auftrag eines gescheiterten Bündels: Eine Entscheidung soll keine seiner Nachrichten verlieren. */
function wholeOrder(scan: InboxScan, rows: readonly InboxClaimRow[], lead: InboxClaimRow, origin: Origin): Order {
  const members = rows.filter(
    (row) => row.claimId && row.claimId === lead.claimId && row.bundle === lead.deliveryId && row.state === lead.state
  )
  const ids = new Set(members.flatMap((row) => source(scan, row)?.message.id ?? []))
  const earlier = origin.thread.messages.filter((message) => ids.has(message.id))
  return { origin, messages: [...earlier, origin.message] }
}

function refusal(reason: string): Exclude<JobResult, { value: unknown }> {
  switch (reason) {
    case 'missing':
    case 'conflict':
    case 'busy':
    case 'uncertain':
    case 'unauthorized':
    case 'invalid_input':
      return { reason }
    default:
      return unavailable
  }
}

export function createInboxJobs(coordinator: InboxCoordinator, claims: InboxClaims, files: EnvironmentFiles) {
  async function list(context: AbsolutePath) {
    const found = await claims.list(context)
    if ('reason' in found) return refusal(found.reason)
    const parsed = v.safeParse(v.array(jobSummary), found.value)
    if (!parsed.success) return unavailable
    const summaries = new Map(
      parsed.output.flatMap((row) => (row.summary ? [[row.messageId, row.summary] as const] : []))
    )
    for (const job of parsed.output) job.summary = summaries.get(job.messageId)
    return { value: parsed.output }
  }

  async function change(context: AbsolutePath, input: JobCommand, live: () => boolean): Promise<JobResult> {
    const parsed = v.safeParse(jobCommand, input)
    if (!parsed.success) return { reason: 'invalid_input' }
    const command = parsed.output
    const root = await coordinator.resolve(context)
    if ('reason' in root || !live()) return unavailable
    const result = await claims.list(context)
    if ('reason' in result) return refusal(result.reason)
    const row = result.value.find((item) => item.deliveryId === command.deliveryId)
    if (!row) return { reason: 'missing' }
    if (command.action.kind === 'resolve') {
      // Der Vermerk bleibt lokal. Eine Bestätigung erzeugt weder einen neuen
      // Auftrag noch eine vermeintliche Antwort des abgebrochenen Agenten.
      const result = await claims.decide(context, command, async () => live())
      return 'reason' in result ? refusal(result.reason) : { value: result.value }
    }
    const scan = await createInboxScanner(files, root.value.root)()
    const origin = source(scan, row)
    if (!scan.complete || !origin || !permitted(scan, origin, row, command.action)) return refused
    const allowed = async () => {
      if (!live() || !(await coordinator.claimProof.source(root.value, row))) return false
      const current = await coordinator.resolve(context)
      if ('reason' in current || current.value.id !== root.value.id || current.value.checkout !== root.value.checkout)
        return false
      const profiles = await scanProfiles(files, root.value.root)
      return live() && profiles.scan.result.complete && permitted(profiles.scan.result, origin, row, command.action)
    }
    return publishDecision(context, command, row, wholeOrder(scan, result.value, row, origin), root.value.id, allowed)
  }

  async function publishDecision(
    context: AbsolutePath,
    command: JobCommand,
    row: InboxClaimRow,
    order: Order,
    inboxId: string,
    allowed: () => Promise<boolean>
  ): Promise<JobResult> {
    const reserved = await claims.decide(context, command, allowed)
    if ('reason' in reserved) return refusal(reserved.reason)
    const event = reserved.value.decision
    if (!event) return conflict
    if (event.notificationId) return { value: reserved.value }
    const notices = await coordinator.publish(context, notification(inboxId, order, row.recipient, event), allowed)
    if ('reason' in notices) return refusal(notices.reason)
    const receipt: JobDecision = { ...event, notificationId: notices.messageId }
    if (command.action.kind === 'reassign') {
      const transfer = replacement(inboxId, order, { id: event.id, action: command.action })
      const next = await coordinator.publish(context, transfer, allowed)
      if ('reason' in next) return refusal(next.reason)
      receipt.replacementId = next.messageId
      receipt.replacementThread = next.threadId
    }
    const final = await claims.decide(context, command, allowed, receipt)
    return 'reason' in final ? refusal(final.reason) : { value: final.value }
  }
  return { list, change }
}
