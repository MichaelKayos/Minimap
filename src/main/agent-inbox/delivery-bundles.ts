/**
 * Mehrere Nachrichten eines Gesprächs an denselben Empfänger in einem Turn (agent-inbox/55). Reine Regeln: wann ein
 * Bündel startet, wer dazugehört, was der Agent liest und wie es zählt.
 *
 * Die jüngste Nachricht führt: Auf sie antwortet der Agent, unter ihrer Zustellung laufen Anspruch und Schreibrecht.
 * Die übrigen folgen ihr (`bundle`) mit demselben Lauf und bekommen denselben Ausgang, jede in ihrer eigenen Zeile.
 */
import { priorityOf, type InboxMessage, type InboxSnapshot } from '../../shared/agent-inbox/model'
import type { AgentProfile } from '../../shared/agent-profiles/model'
import type { SessionId } from '../../shared/brands'
import { chosen, reservedTask } from './chain-controls'
import type { DeliveryRecord } from './delivery-journal'

export interface BundlePolicy {
  /** So lange muss nach der jüngsten Nachricht Ruhe sein. */
  quietMs: number
  /** So lange wartet die älteste Nachricht höchstens. */
  longestMs: number
  /** Ab so vielen Nachrichten startet der Turn ohne weiteres Warten. */
  count: number
  /** So viel Text passt ungekürzt in den Auftrag des Prompts; was darüber liegt, folgt im nächsten Turn. */
  bytes: number
}

/** Ruhe, Höchstwartezeit und Anzahl nach der Entscheidung zu agent-inbox/55. */
export const inboxBundling: BundlePolicy = { quietMs: 20_000, longestMs: 60_000, count: 20, bytes: 20_000 }

export interface BundleItem {
  row: DeliveryRecord
  message: InboxMessage
  thread: InboxSnapshot['threads'][number]
}

/** Die Nachrichten eines Turns in der Folge des Gesprächs; die letzte führt. */
export type Bundle = [...BundleItem[], BundleItem]

/** Eine Zustellung mit dem Lauf, der für sie reserviert ist. */
export type ReservedItem = BundleItem & { row: DeliveryRecord & { sessionId: SessionId; runId: string } }

const urgent = ({ message }: BundleItem) => priorityOf(message) === 'urgent'

/** Antworten des Menschen und Fortsetzungen haben einen eigenen Rückweg und starten einzeln und sofort. */
function alone({ message }: BundleItem): boolean {
  const continues = message.continuation !== undefined && message.continuation !== 'none'
  return !message.expectsResponse || message.questionAction !== undefined || continues
}

function sameTurn(a: DeliveryRecord, b: DeliveryRecord): boolean {
  return (
    a.threadId === b.threadId &&
    a.recipient === b.recipient &&
    a.checkout === b.checkout &&
    a.managed?.inboxId === b.managed?.inboxId &&
    a.managed?.checkout === b.managed?.checkout &&
    a.managed?.profileHash === b.managed?.profileHash
  )
}

/**
 * Die eine Antwort geht an alle Absender. In V2 sieht jeder Agent nur, was von ihm oder an ihn ging; dort bekäme er sonst
 * die Antwort auf die Nachricht eines anderen. Den Prompt aus V1 liest jeder mit dem ganzen Gespräch.
 */
function sharesAnswer(anchor: BundleItem, item: BundleItem, allowedTargets: readonly string[]): boolean {
  const senders = [anchor.message.from, item.message.from]
  if (senders[0] === senders[1]) return true
  return !anchor.row.managed && senders.every((sender) => allowedTargets.includes(sender))
}

function readyAt(items: readonly BundleItem[], policy: BundlePolicy): number {
  // Dringendes, eine Freigabe und ein erneuter Versuch warten nicht; ohne Zeitpunkt ist das Fenster längst vorbei.
  const now = ({ row }: BundleItem) => chosen(row) || row.attempt > 0 || row.receivedAt === undefined
  if (items.length >= policy.count || items.some((item) => urgent(item) || now(item))) return 0
  const times = items.map(({ row }) => row.receivedAt ?? 0)
  return Math.min(Math.max(...times) + policy.quietMs, Math.min(...times) + policy.longestMs)
}

const position = ({ thread, message }: BundleItem) => thread.messages.findIndex(({ id }) => id === message.id)

type Order = Omit<InboxMessage, 'isNew'>

function section({ from, kind, body, context, question, priority }: Order, index: number, all: readonly unknown[]) {
  const details = context || question || priority ? '\n' + JSON.stringify({ context, question, priority }) : ''
  return `${index + 1}/${all.length} · ${from} · ${kind}\n${body}${details}`
}

/**
 * Der Anker ist immer dabei, sonst liefe eine gewählte Nachricht nie. Dann Dringendes, dann das Älteste, solange der Text
 * ungekürzt bleibt; das Ergebnis in der Folge des Gesprächs.
 */
function fitting(anchor: BundleItem, joined: readonly BundleItem[], bytes: number): Bundle {
  const size = ({ message }: BundleItem) =>
    Buffer.byteLength(section(message, 99, joined) + JSON.stringify(message.references))
  const ordered = joined.toSorted((a, b) => Number(urgent(b)) - Number(urgent(a)) || position(a) - position(b))
  let used = size(anchor)
  const rest = ordered.findIndex((item) => (used += size(item)) > bytes)
  const chosen = [anchor, ...(rest < 0 ? ordered : ordered.slice(0, rest))]
  const sorted = chosen.toSorted((a, b) => position(a) - position(b))
  const lead = sorted.pop() ?? anchor
  return [...sorted, lead]
}

type BundlePlan = { ids: string[] } & ({ at: number } | { items: Bundle })

/** Das Bündel um `anchor`: seine Nachrichten, oder ab wann es starten darf. Ohne Regel startet jede Nachricht allein. */
export function planBundle(
  anchor: BundleItem,
  others: readonly BundleItem[],
  profile: Pick<AgentProfile, 'allowedTargets' | 'activation'>,
  policy: BundlePolicy | undefined,
  now: number
): BundlePlan {
  if (!policy || alone(anchor)) return { ids: [anchor.row.id], items: [anchor] }
  const joins = (item: BundleItem) =>
    item.row.id !== anchor.row.id &&
    sameTurn(anchor.row, item.row) &&
    !alone(item) &&
    sharesAnswer(anchor, item, profile.allowedTargets) &&
    (profile.activation !== 'manual' || item.row.approved)
  const joined = others.filter(joins)
  const group = [...joined, anchor]
  const at = readyAt(group, policy)
  if (at > now) return { ids: group.map(({ row }) => row.id), at }
  const items = fitting(anchor, joined, policy.bytes)
  return { ids: items.map(({ row }) => row.id), items }
}

/** Der Auftrag, den der Agent liest: die führende Nachricht, ihr Text um die übrigen in ihrer Folge ergänzt. */
export function bundledMessage<M extends Order>(messages: readonly [...M[], M]): M {
  const lead = messages[messages.length - 1]!
  if (messages.length === 1) return lead
  const references = new Map(messages.flatMap((message) => message.references.map((r) => [JSON.stringify(r), r])))
  return {
    ...lead,
    body: messages.map(section).join('\n\n'),
    references: [...references.values()],
    context: undefined,
    question: undefined,
    priority: undefined
  }
}

/** Alle, denen die eine Antwort gilt. */
export const sendersOf = (items: readonly Pick<BundleItem, 'message'>[]): string[] => [
  ...new Set(items.map(({ message }) => message.from))
]

/**
 * Die Zeilen des reservierten Laufs, die führende zuletzt. Je Kette zählt eine Aktivierung, für die Stundengrenzen das
 * ganze Bündel als ein Start.
 */
export function reserveBundle(
  items: readonly BundleItem[],
  run: Required<Pick<DeliveryRecord, 'account' | 'sessionState'>> & { sessionId: SessionId; runId: string },
  now: number
): ReservedItem[] {
  const lead = items.at(-1)?.row.id
  const counted = new Map<string, DeliveryRecord>()
  for (const { row } of items) {
    const known = counted.get(row.correlationId)
    if (!known || (row.delegated && !known.delegated)) counted.set(row.correlationId, row)
  }
  return items.map((item) => {
    const { row, message } = item
    const { starts, ...task } = reservedTask(message, row, now)
    const follows = row.id !== lead
    const counts = counted.get(row.correlationId) === row
    const reserved = {
      ...row,
      ...run,
      ...task,
      status: 'running' as const,
      reason: undefined,
      updatedAt: now,
      starts: follows ? (row.starts ?? []) : starts,
      bundle: follows ? lead : undefined,
      uncounted: counts ? row.uncounted : (row.uncounted ?? 0) + 1,
      attempt: row.attempt + 1,
      firstStartedAt: row.firstStartedAt ?? now
    }
    return { ...item, row: reserved }
  })
}

/** Alle Zustellungen desselben Bündels im selben Zustand, solange sie noch zusammengehören. */
export function bundleOf(row: DeliveryRecord, rows: Iterable<DeliveryRecord>): DeliveryRecord[] {
  const lead = row.bundle ?? row.id
  const same = (other: DeliveryRecord) =>
    other.id === row.id ||
    ((other.id === lead || other.bundle === lead) &&
      other.runId !== undefined &&
      other.runId === row.runId &&
      other.status === row.status &&
      other.reason === row.reason)
  return [...rows].filter(same)
}
