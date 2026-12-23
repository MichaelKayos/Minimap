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
import type { PublicationRequest } from './publication'
import { createInboxScanner, scanProfiles, type InboxScan } from './scan'
import { messagesFor } from '../../shared/i18n'

type Origin = { thread: InboxScan['threads'][number]; message: InboxScan['threads'][number]['messages'][number] }
type Target = Extract<JobAction, { kind: 'reassign' }>
const refused = { reason: 'unauthorized' } as const
const conflict = { reason: 'conflict' } as const
const unavailable = { reason: 'unavailable' } as const

function source(scan: InboxScan, row: InboxClaimRow): Origin | undefined {
  const thread = scan.threads.find((t) => t.id === row.threadId)
  if (!thread || thread.lifecycle !== 'open' || !thread.participants.includes(INBOX_OWNER)) return
  const message = thread.messages.find((m) => m.id === row.messageId)
  if (!message || message.fingerprint !== row.fingerprint || !message.to.includes(row.recipient)) return
  // Nach einem Anspruch zählt die Zustellung. Auch eine einfache Nachricht kann als Auftrag scheitern.
  if (!row.claimId && !['assignment', 'handoff', 'question'].includes(message.kind)) return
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

function notification(inboxId: string, origin: Origin, recipient: string, decision: JobDecision): PublicationRequest {
  const { thread, message } = origin
  const action = decision.action
  const target = action.kind === 'reassign' ? ' → ' + action.target : ''
  const title = messagesFor(decision.language).agentMessages.jobOutcome[action.kind]
  const to = [...new Set([recipient, message.from])].filter((person) => person !== INBOX_OWNER)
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

function replacement(inboxId: string, { thread, message }: Origin, id: string, action: Target): PublicationRequest {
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
    body: action.note + '\n\n' + message.body,
    references: [...message.references, { kind: 'artifact', path }]
  }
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
    return publishDecision(context, command, row, origin, root.value.id, allowed)
  }

  async function publishDecision(
    context: AbsolutePath,
    command: JobCommand,
    row: InboxClaimRow,
    origin: Origin,
    inboxId: string,
    allowed: () => Promise<boolean>
  ): Promise<JobResult> {
    const reserved = await claims.decide(context, command, allowed)
    if ('reason' in reserved) return refusal(reserved.reason)
    const event = reserved.value.decision
    if (!event) return conflict
    if (event.notificationId) return { value: reserved.value }
    const notices = await coordinator.publish(context, notification(inboxId, origin, row.recipient, event), allowed)
    if ('reason' in notices) return refusal(notices.reason)
    const receipt: JobDecision = { ...event, notificationId: notices.messageId }
    if (command.action.kind === 'reassign') {
      const transfer = replacement(inboxId, origin, event.id, command.action)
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
