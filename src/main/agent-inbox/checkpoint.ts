import { sameBranch } from './inbox-root'
import * as v from 'valibot'
import { inboxIdSchema, messageSchema } from '../../shared/agent-inbox/model'
import { INBOX_OWNER } from '../../shared/agent-inbox/questions'
import { SHIPPED_AGENT_ADDRESS, SHIPPED_AGENT_ID } from '../../shared/agent-profiles/shipped-agent'
import { parsedJson } from '../../shared/workflow/repo-config'
import type { InboxJournal } from '../ports/inbox-journal'
import type { InboxRoot } from './inbox-root'
import { ownsProfile, type InboxScan } from './scan'

const digest = v.pipe(v.string(), v.regex(/^[0-9a-f]{64}$/))
const identity = v.strictObject({
  id: inboxIdSchema,
  threadId: inboxIdSchema,
  actor: messageSchema.entries.from,
  fingerprint: digest
})
const origin = v.picklist(['verified', 'approval', 'conflict'])
const pending = v.strictObject({ ...identity.entries, origin })
const checkpoint = v.strictObject({
  version: v.literal(1),
  inboxId: v.pipe(v.string(), v.uuid()),
  checkout: v.nullable(v.string()),
  initial: v.optional(v.literal(true)),
  intents: v.optional(v.array(identity)),
  known: v.array(identity),
  receipts: v.array(identity),
  pending: v.array(pending)
})
const receiptEvent = v.strictObject({
  version: v.literal(2),
  inboxId: checkpoint.entries.inboxId,
  checkout: checkpoint.entries.checkout,
  initial: v.boolean(),
  receipt: identity
})

type Seen = v.InferOutput<typeof identity>
type Checkpoint = v.InferOutput<typeof checkpoint>
export type PendingPublication = v.InferOutput<typeof pending>

function key(item: Seen) {
  return JSON.stringify([item.id, item.threadId, item.actor, item.fingerprint])
}
function unique(items: Seen[]) {
  return items.length === new Set(items.map((item) => item.id)).size
}

const intentEvent = v.strictObject({ ...receiptEvent.entries, version: v.literal(3) })
const eventSchema = v.variant('version', [checkpoint, receiptEvent, intentEvent])

function initialCheckpoint(entry: v.InferOutput<typeof receiptEvent | typeof intentEvent>): Checkpoint {
  return {
    version: 1,
    inboxId: entry.inboxId,
    checkout: entry.checkout,
    known: [],
    receipts: [],
    pending: [],
    ...(entry.initial ? { initial: true } : {})
  }
}

/** Vor dem ersten vollständigen Dateiabgleich gelten nur die hier belegten Publikationen.
 * Der Schreiber hängt eine Quittung an, ohne alle schon bekannten IDs zu kopieren. */
export function appendReceipt(
  journal: InboxJournal,
  root: InboxRoot,
  initial: boolean,
  receipt: Seen,
  version: 2 | 3 = 2
) {
  const event = { version, inboxId: root.id, checkout: root.checkout, initial, receipt }
  return journal.append(JSON.stringify(event))
}

function applyEvent(previous: Checkpoint | undefined, entry: v.InferOutput<typeof eventSchema>): Checkpoint {
  if (entry.version === 1) return entry
  const current = previous && sameBranch(previous.checkout, entry.checkout) ? previous : initialCheckpoint(entry)
  if (entry.version === 3) {
    current.intents ??= []
    current.intents.push(entry.receipt)
    return current
  }
  if (current.intents) current.intents = current.intents.filter((item) => key(item) !== key(entry.receipt))
  current.receipts.push(entry.receipt)
  return current
}

export function previousCheckpoint(
  journal: InboxJournal,
  root: InboxRoot
): { value: Checkpoint | undefined } | { reason: 'damaged' } {
  let last: Checkpoint | undefined
  for (const line of journal.lines) {
    const parsed = v.safeParse(eventSchema, parsedJson(line))
    if (!parsed.success || parsed.output.inboxId !== root.id) return { reason: 'damaged' }
    last = applyEvent(last, parsed.output)
  }
  if (last && ![last.known, last.receipts, last.pending, last.intents ?? []].every(unique))
    return { reason: 'damaged' } as const
  return { value: last }
}

export async function saveCheckpoint(journal: InboxJournal, current: Checkpoint, previous?: Checkpoint) {
  const line = JSON.stringify(current)
  if (line === JSON.stringify(previous)) return { ok: true } as const
  return journal.append(line)
}

type Source = InboxScan['threads'][number]['messages'][number]
/**
 * Der mitgelieferte Agent antwortet auf jede Nachricht des Menschen, auch auf eine schlichte. Vorgemerkt
 * startet sie sonst niemanden: Die Zustellung an Profile verlangt weiter `expectsResponse` (`dispatch-plan.ts`).
 * Gehört seine Kennung einem Profil des Projekts, auch einem unlesbaren, gilt für dieses die Wahl des Nutzers.
 * Was vorher vorgemerkt war, bleibt es: Fehlt das Profil wieder, antwortet der Agent darauf.
 */
function forShippedAgent({ from, to }: Source, shippedRests: boolean) {
  return !shippedRests && from === INBOX_OWNER && to.includes(SHIPPED_AGENT_ADDRESS)
}

function eligible(
  thread: InboxScan['threads'][number],
  message: Source,
  tracked: ReadonlySet<string>,
  shippedRests: boolean
) {
  return (
    message.schemaVersion === 2 &&
    thread.lifecycle === 'open' &&
    (message.expectsResponse || forShippedAgent(message, shippedRests)) &&
    !tracked.has('.minimap/chats/' + thread.id + '/' + message.id + '.md')
  )
}

function inventory(root: InboxRoot, tracked: ReadonlySet<string>, shippedRests: boolean, prior?: Checkpoint) {
  // Unbestätigte Veröffentlichungen bleiben bis zur Quittung außerhalb der
  // Dateierkennung. Ein verlorener Abgleich stellt keinen Auftrag wieder her.
  const intents = new Set(prior?.intents?.map((item) => item.id))
  const known = new Map(prior?.known.map((row) => [row.id, row]))
  const receipts = new Map(prior?.receipts.map((row) => [row.id, row]))
  const waiting = new Map(prior?.pending.map((row) => [row.id, row]))
  const pending: PendingPublication[] = []

  function visit(thread: InboxScan['threads'][number], message: Source) {
    if (intents.has(message.id)) return
    const row = { id: message.id, threadId: thread.id, actor: message.from, fingerprint: message.fingerprint }
    const seen = known.get(row.id)
    const receipt = receipts.get(row.id)
    receipts.delete(row.id)
    if (!seen) known.set(row.id, row)
    const rests = shippedRests && !waiting.has(row.id)
    if (!prior || (prior.initial && !receipt) || !eligible(thread, message, tracked, rests)) return
    const status = classify(row, seen, receipt, waiting.get(row.id))
    if (prior.checkout !== root.checkout && status !== 'verified') return
    if (status) pending.push({ ...row, origin: status })
  }
  return { visit, pending, known, receipts }
}

/** Bekannte IDs bleiben auch nach Entfernen einer Datei belegt. Ein lokaler Beleg
 * ist nur im selben Checkout und für genau die veröffentlichten Bytes gültig. */
export function reconcile(
  root: InboxRoot,
  scan: InboxScan,
  tracked: ReadonlySet<string>,
  old?: Checkpoint
): Checkpoint {
  const prior = sameBranch(old?.checkout, root.checkout) ? old : undefined
  const { visit, pending, known, receipts } = inventory(root, tracked, ownsProfile(scan, SHIPPED_AGENT_ID), prior)
  for (const thread of scan.threads) {
    for (const message of thread.messages) visit(thread, message)
  }
  return {
    version: 1,
    inboxId: root.id,
    checkout: root.checkout,
    ...(prior?.intents?.length ? { intents: prior.intents } : {}),
    known: [...known.values()],
    receipts: [...receipts.values()],
    pending
  }
}

function classify(
  row: Seen,
  seen?: Seen,
  receipt?: Seen,
  waiting?: PendingPublication
): PendingPublication['origin'] | undefined {
  if ((seen && key(seen) !== key(row)) || (receipt && key(receipt) !== key(row))) return 'conflict'
  if (seen) return waiting?.origin
  return receipt ? 'verified' : 'approval'
}
