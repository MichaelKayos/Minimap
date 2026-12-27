import { createHash } from 'node:crypto'
import type { ChainRule, DeliveryReason, DeliverySettings, ManageChain } from '../../shared/agent-inbox/delivery'
import {
  chainIncrements as increments,
  chainMaximum as maximum,
  isChainLimit,
  isProviderStop
} from '../../shared/agent-inbox/delivery'
import type { InboxMessage } from '../../shared/agent-inbox/model'
import type { DeliveryJournal, DeliveryRecord } from './delivery-journal'

type Changes = Parameters<DeliveryJournal['append']>[0]
type Extend = Extract<ManageChain, { action: 'extend' }>
export function effectiveLimits(journal: DeliveryJournal, id: string) {
  const { settings, chains } = journal
  const extra = chains.get(id)?.extra
  const limit = (key: Extend['limit']) => Math.min(maximum[key], settings[key] + (extra?.[key] ?? 0))
  return {
    ...settings,
    activations: limit('activations'),
    delegations: limit('delegations'),
    chainMinutes: limit('chainMinutes'),
    turnMinutes: limit('turnMinutes')
  }
}
function extended(journal: DeliveryJournal, current: ChainRule, { expected, limit }: Extend): ChainRule | undefined {
  const value = effectiveLimits(journal, current.correlationId)[limit]
  if (value !== expected || value >= maximum[limit]) return
  const extra = Math.min(maximum[limit], value + increments[limit]) - journal.settings[limit]
  return { ...current, extra: { ...current.extra, [limit]: extra } }
}
function updateChain(journal: DeliveryJournal, command: Exclude<ManageChain, { action: 'agent' | 'emergency' }>) {
  const { correlationId } = command
  const current = journal.chains.get(correlationId) ?? { correlationId, paused: false, ended: false, extra: {} }
  if (current.ended) return
  if (command.action === 'extend') return extended(journal, current, command)
  return { ...current, paused: command.action !== 'resume', ended: command.action === 'end' }
}
export function controlChanges(journal: DeliveryJournal, command: ManageChain, updatedAt: number): Changes | undefined {
  if (command.action === 'emergency') return { settings: { ...journal.settings, paused: true } }
  if (command.action === 'agent') {
    const agents = new Set(journal.pausedAgents)
    if (command.paused) agents.add(command.recipient)
    else agents.delete(command.recipient)
    return { pausedAgents: [...agents] }
  }
  const rows = [...journal.deliveries.values()].filter((r) => r.correlationId === command.correlationId)
  const chain = updateChain(journal, command)
  if (!chain || !rows.length) return
  if (!chain.ended) return { chain }
  const deliveries = rows
    .filter(waiting)
    .map((r) => ({ ...r, status: 'blocked' as const, reason: 'chain-ended' as const, updatedAt }))
  return { chain, deliveries }
}
const temporary: readonly DeliveryReason[] = ['hour-limit', 'agent-limit', 'queue-limit', 'active-limit']
export function waiting(row: DeliveryRecord) {
  if (row.status === 'queued') return true
  if (row.status !== 'blocked' || !row.reason) return false
  if (isProviderStop(row.reason) || temporary.includes(row.reason)) return true
  return row.attempt === 0 && isChainLimit(row.reason)
}
/** Was der Nutzer selbst gestartet hat, geht vor und wartet nicht. */
export const chosen = ({ approved, limitLifted }: DeliveryRecord) => approved || limitLifted === true

export function held(journal: DeliveryJournal, row: DeliveryRecord) {
  const rule = journal.chains.get(row.correlationId)
  return journal.pausedAgents.includes(row.recipient) || (rule?.paused === true && !rule.ended)
}

function recent(row: DeliveryRecord, since: number) {
  if (row.starts) return row.starts.filter((t) => t > since).length
  return row.updatedAt > since ? row.attempt : 0
}

/** Ob für eine weitere Kette ein Platz frei ist; eine, die schon läuft, braucht keinen. */
function freeSlot({ activeChains }: DeliverySettings, rows: DeliveryRecord[], row: DeliveryRecord): boolean {
  const running = rows.filter((r) => r.status === 'running')
  if (!activeChains || running.some((r) => r.correlationId === row.correlationId)) return true
  // Ein Turn mit mehreren Ketten belegt einen Platz, den seiner führenden Nachricht.
  const slots = new Set(running.filter((r) => r.bundle === undefined).map((r) => r.correlationId))
  return slots.size < activeChains
}

/** Die Starts der letzten Stunde, gesamt und je Empfänger. */
function hourlyLimit(
  { hourly, perAgent }: DeliverySettings,
  rows: DeliveryRecord[],
  { recipient }: DeliveryRecord,
  now: number
): DeliveryReason | undefined {
  const starts = (records: DeliveryRecord[]) =>
    records.reduce((total, record) => total + recent(record, now - 3600000), 0)
  if (hourly && starts(rows) >= hourly) return 'hour-limit'
  if (perAgent && starts(rows.filter((r) => r.recipient === recipient)) >= perAgent) return 'agent-limit'
}

function capacity(
  settings: DeliverySettings,
  rows: DeliveryRecord[],
  row: DeliveryRecord,
  now: number,
  follows: boolean
): DeliveryReason | undefined {
  // Wer in einem Turn mitläuft, belegt keinen weiteren Platz.
  if (!follows) {
    if (settings.queue && rows.filter(waiting).indexOf(row) >= settings.queue) return 'queue-limit'
    if (!freeSlot(settings, rows, row)) return 'active-limit'
  }
  return hourlyLimit(settings, rows, row, now)
}

/** Neue IDs und reine Schreibvarianten sind kein Fortschritt. Nur der Digest bleibt lokal. */
function taskKey(message: InboxMessage) {
  const normalized = message.body.normalize('NFKC').toLowerCase().replace(/\s+/gu, ' ').trim()
  return createHash('sha256')
    .update(JSON.stringify([normalized, message.references, message.context]))
    .digest('hex')
}
function repetition(prior: DeliveryRecord[], row: DeliveryRecord, message: InboxMessage): DeliveryReason | undefined {
  const task = taskKey(message)
  const sameAgent = prior.filter((r) => r.recipient === row.recipient)
  // Ein gescheitertes Bündel ist ein Fehler, nicht einer je Nachricht. Eine Unterbrechung ist keiner.
  const failures = sameAgent
    .filter((r) => r.status === 'failed' && r.reason !== 'interrupted')
    .map((r) => r.runId ?? r.id)
  if (new Set(failures).size >= 2) return 'repeated-failure'
  if (sameAgent.some((r) => r.task === task)) return 'repeated-task'
  const predecessors = prior.filter((r) => r.task === task && r.delegated)
  if (predecessors.some((r) => r.sender === 'agent:' + row.recipient) || predecessors.length >= 2) return 'cycle'
}

export function additionalLimit(
  journal: DeliveryJournal,
  row: DeliveryRecord,
  message: InboxMessage | undefined,
  now: number,
  follows = false
): DeliveryReason | undefined {
  if (journal.chains.get(row.correlationId)?.ended) return 'chain-ended'
  const rows = [...journal.deliveries.values()]
  const reason = capacity(journal.settings, rows, row, now, follows)
  if (reason || !message || !row.delegated || row.approved) return reason
  // Was im selben Lauf lief, ist kein früherer Auftrag.
  const together = (r: DeliveryRecord) => row.runId !== undefined && r.runId === row.runId
  const prior = rows.filter(
    (r) => r.id !== row.id && r.correlationId === row.correlationId && r.attempt > 0 && !together(r)
  )
  return repetition(prior, row, message)
}

export function reservedTask(message: InboxMessage, row: DeliveryRecord, now: number) {
  const starts = (row.starts ?? []).filter((start) => start > now - 3600000)
  return { task: taskKey(message), sender: message.from, starts: [...starts, now] }
}
