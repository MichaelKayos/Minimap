import type {
  DeliveryChain,
  DeliveryControl,
  DeliveryReason,
  DeliverySettings,
  DeliveryStatus
} from '../../shared/agent-inbox/delivery'
import type { AgentProfile, InboxMessage, InboxSnapshot } from '../../shared/agent-inbox/model'
import type { DeliveryJournal, DeliveryRecord } from './delivery-journal'

type Chat = InboxSnapshot['threads'][number]

const transitions: Record<DeliveryStatus, readonly DeliveryStatus[]> = {
  queued: ['awaiting_approval', 'running', 'blocked', 'canceled'],
  awaiting_approval: ['queued', 'canceled'],
  running: ['completed', 'failed', 'uncertain', 'blocked', 'canceled', 'awaiting_approval'],
  completed: [],
  failed: ['queued', 'canceled'],
  uncertain: ['completed', 'queued', 'canceled'],
  blocked: ['queued', 'canceled'],
  canceled: []
}

export function transition(row: DeliveryRecord, status: DeliveryStatus, at: number, reason?: DeliveryReason) {
  if (row.status !== status && !transitions[row.status].includes(status)) return undefined
  return { ...row, status, updatedAt: at, reason }
}

const inactiveAgentKinds: readonly InboxMessage['kind'][] = ['response', 'decision', 'status']

export function routeRecipients(message: InboxMessage, thread: Chat): string[] {
  if (!message.expectsResponse || thread.lifecycle !== 'open' || message.kind === 'status') return []
  if (message.from.startsWith('agent:') && inactiveAgentKinds.includes(message.kind)) return []
  return [...new Set(message.to)]
    .filter((name) => name.startsWith('agent:') && name !== message.from)
    .map((name) => name.slice('agent:'.length))
}

const actor = (profile: AgentProfile) => 'agent:' + profile.id

export function authorized(
  message: InboxMessage,
  thread: Chat,
  recipient: AgentProfile | undefined,
  profiles: InboxSnapshot['profiles'],
  prior: Iterable<DeliveryRecord>,
  checkout: string | null
): recipient is AgentProfile {
  if (!recipient || recipient.activation === 'disabled') return false
  if (!thread.participants.includes(message.from) || !thread.participants.includes(actor(recipient))) return false
  if (message.to.some((name) => !thread.participants.includes(name))) return false
  if (message.from.startsWith('human:')) return message.from === 'human:owner'
  const sender = profiles.find((profile) => actor(profile) === message.from)
  if (!sender || sender.activation === 'disabled' || !message.to.every((name) => sender.allowedTargets.includes(name)))
    return false
  // Nur eine von einem Menschen begonnene Kette mit einem Turn dieses Absenders darf weiterlaufen.
  return Array.from(prior).some(
    (row) =>
      row.correlationId === message.correlationId &&
      row.checkout === checkout &&
      row.attempt > 0 &&
      row.recipient === sender.id &&
      (row.status === 'running' || row.status === 'completed')
  )
}

/** Zähler für das Read-Model aus denselben reservierten Versuchen wie die Grenzen. */
export function deliveryChains(records: Iterable<DeliveryRecord>, now: number): DeliveryChain[] {
  const chains = new Map<string, DeliveryChain>()
  for (const { correlationId, attempt, delegated, firstStartedAt } of records) {
    const current = chains.get(correlationId) ?? { correlationId, activations: 0, delegations: 0, minutes: 0 }
    current.activations += attempt
    if (delegated) current.delegations += attempt
    if (firstStartedAt !== undefined)
      current.minutes = Math.max(current.minutes, Math.floor((now - firstStartedAt) / 60_000))
    chains.set(correlationId, current)
  }
  return [...chains.values()]
}

function chainUsage(row: DeliveryRecord, records: Iterable<DeliveryRecord>, now: number) {
  let starts = 0
  let delegations = 0
  let first = now
  for (const other of records) {
    if (other.correlationId !== row.correlationId || other.attempt === 0) continue
    starts += other.attempt
    if (other.delegated) delegations += other.attempt
    first = Math.min(first, other.firstStartedAt ?? now)
  }
  return { starts, delegations, first }
}

export function chainDeadline(
  row: DeliveryRecord,
  records: Iterable<DeliveryRecord>,
  settings: DeliverySettings,
  now: number
): number {
  return chainUsage(row, records, now).first + settings.chainMinutes * 60_000
}

export function turnDeadline(row: DeliveryRecord, journal: DeliveryJournal, now: number) {
  const { deliveries, settings } = journal
  const chainEnd = chainDeadline(row, deliveries.values(), settings, now)
  const turnEnd = now + settings.turnMinutes * 60_000
  return turnEnd < chainEnd
    ? ({ at: turnEnd, reason: 'timeout' } as const)
    : ({ at: chainEnd, reason: 'chain-timeout' } as const)
}

export function chainLimit(
  row: DeliveryRecord,
  records: Iterable<DeliveryRecord>,
  settings: DeliverySettings,
  now: number
): DeliveryReason | undefined {
  const { starts, delegations, first } = chainUsage(row, records, now)
  if (now >= first + settings.chainMinutes * 60_000) return 'chain-timeout'
  if (starts >= settings.activations) return 'activation-limit'
  if (row.delegated && delegations >= settings.delegations) return 'delegation-limit'
  return undefined
}

export function turnPrompt(
  profile: AgentProfile,
  thread: Chat,
  message: InboxMessage,
  selected: DeliveryRecord['history'],
  template?: string
): string {
  const maxBytes = 64 * 1024
  const toBytes = (text: string) => Buffer.from(text, 'utf8')
  const fingerprints = new Map(selected.map(({ id, fingerprint }) => [id, fingerprint]))
  const history = thread.messages
    .filter(({ id, fingerprint }) => fingerprints.get(id) === fingerprint)
    .map(({ from, body }) => from + '\n' + body)
    .join('\n\n')
  // Die adressierte Nachricht hat Vorrang. Pfade werden für den Turn nicht gelesen.
  const references = message.references.map((reference) => ('path' in reference ? reference.path : reference.id))
  const details = references.length ? '\nReferences: ' + references.join(', ') : ''
  const assignment = toBytes('Assignment from ' + message.from + ':\n' + message.body + details).subarray(
    0,
    maxBytes / 2
  )
  const role = toBytes(
    [profile.body, template, 'Allowed recipients: ' + profile.allowedTargets.join(', ')].filter(Boolean).join('\n\n')
  ).subarray(0, maxBytes / 4)
  const prefix = 'Role:\n' + role.toString('utf8') + '\n\n' + assignment.toString('utf8') + '\n\n'
  const historyBytes = toBytes(history)
  const limit = maxBytes - toBytes(prefix).length - 100
  const marker = historyBytes.length > limit ? 'History truncated:\n' : 'History:\n'
  return prefix + marker + historyBytes.subarray(Math.max(0, historyBytes.length - limit)).toString('utf8')
}

function eligible(row: DeliveryRecord, active: DeliveryRecord[], paused: string[]): boolean {
  if (row.status !== 'queued' && !(row.status === 'blocked' && row.reason === 'provider-unavailable')) return false
  if (paused.includes(row.threadId)) return false
  return !active.some(({ threadId, recipient }) => threadId === row.threadId || recipient === row.recipient)
}

export function nextCandidate(
  journal: Pick<DeliveryJournal, 'deliveries' | 'pausedThreads'>,
  active: DeliveryRecord[],
  seen: ReadonlySet<string>,
  lastThread: string | undefined
): DeliveryRecord | undefined {
  const records = [...journal.deliveries.values()]
  const choices = records.filter((row) => !seen.has(row.id) && eligible(row, active, journal.pausedThreads))
  const prioritized = choices.filter(({ approved }) => approved)
  const group = prioritized.length ? prioritized : choices
  const threadIds = [...new Set(records.map(({ threadId }) => threadId))]
  const offset = threadIds.indexOf(lastThread ?? '') + 1
  for (const threadId of [...threadIds.slice(offset), ...threadIds.slice(0, offset)]) {
    const row = group.find((candidate) => candidate.threadId === threadId)
    if (row) return row
  }
  return undefined
}

export function controlledDelivery(
  row: DeliveryRecord,
  action: DeliveryControl['action'],
  now: number
): DeliveryRecord | undefined {
  if (action === 'cancel' && row.status !== 'running') return transition(row, 'canceled', now)
  if (action === 'run' && row.status === 'awaiting_approval' && row.reason !== 'permission-contact-unavailable')
    return transition({ ...row, approved: true }, 'queued', now)
  if (action === 'retry' && canRetry(row)) return transition(row, 'queued', now)
  return undefined
}

function canRetry({ status, reason }: DeliveryRecord): boolean {
  return status === 'failed' || status === 'uncertain' || (status === 'blocked' && reason === 'provider-unavailable')
}

export function interruptedDeliveries(rows: Iterable<DeliveryRecord>, now: number): DeliveryRecord[] {
  return Array.from(rows).flatMap((row) => {
    const next = row.status === 'running' ? transition(row, 'uncertain', now, 'interrupted') : undefined
    return next ? [next] : []
  })
}
