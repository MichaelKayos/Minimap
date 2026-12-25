import { randomUUID } from 'node:crypto'
import type { Sha256OfText } from '../../shared/text-shape'
import * as v from 'valibot'
import { inboxIdSchema, messageSchema } from '../../shared/agent-inbox/model'
import type { ChatWriteResult } from '../../shared/agent-inbox/chat-writes'
import { parsedJson } from '../../shared/workflow/repo-config'
import type { InboxJournal, JournalRefusal } from '../ports/inbox-journal'
import { messageText, publicationDocument, publicationSchema, type PublicationDocument } from './publication-document'

const digest = v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
const reservation = v.strictObject({
  version: v.literal(1),
  kind: v.literal('reserve'),
  key: digest,
  content: digest,
  execution: v.optional(digest),
  terminal: v.boolean(),
  threadId: inboxIdSchema,
  messageId: inboxIdSchema,
  createdAt: messageSchema.entries.createdAt,
  fingerprint: digest
})
const entrySchema = v.variant('kind', [
  reservation,
  v.strictObject({ version: v.literal(1), kind: v.literal('published'), key: digest, messageId: inboxIdSchema })
])
type Reservation = v.InferOutput<typeof reservation>
type Entry = v.InferOutput<typeof entrySchema>
type RecordState = { row: Reservation; published: boolean }
type Index = { records: Map<string, RecordState>; terminals: Set<string> }
type Command = v.InferOutput<typeof publicationSchema>
export type PublicationRequest = v.InferInput<typeof publicationSchema>
type Receipt = Pick<Reservation, 'threadId' | 'messageId' | 'createdAt' | 'fingerprint'> & { ok: true }
type PublicationResult =
  | Receipt
  | Exclude<ChatWriteResult, { ok: true }>
  | JournalRefusal
  | { reason: 'conflict' | 'unauthorized' }
export type BeforeReservation = (
  receipt: Pick<Reservation, 'messageId' | 'threadId' | 'fingerprint'>
) => Promise<boolean>
type Save = (docs: PublicationDocument, phase: 'new' | 'recover' | 'published') => Promise<ChatWriteResult>

function apply(index: Index, entry: Entry): boolean {
  const prior = index.records.get(entry.key)
  if (entry.kind === 'published') {
    if (!prior || prior.published || prior.row.messageId !== entry.messageId) return false
    prior.published = true
    return true
  }
  if (prior || (entry.execution && index.terminals.has(entry.execution))) return false
  if (entry.terminal) {
    if (!entry.execution) return false
    index.terminals.add(entry.execution)
  }
  index.records.set(entry.key, { row: entry, published: false })
  return true
}

export function restorePublications(journal: Pick<InboxJournal, 'lines'>): Index | JournalRefusal {
  const index: Index = { records: new Map(), terminals: new Set() }
  for (const line of journal.lines) {
    const parsed = v.safeParse(entrySchema, parsedJson(line))
    if (!parsed.success || !apply(index, parsed.output)) return { reason: 'damaged' }
  }
  return index
}

type Keyed = Pick<Command, 'inboxId' | 'actor' | 'idempotencyKey'>
const keyOf = ({ inboxId, actor, idempotencyKey }: Keyed, hash: Sha256OfText) =>
  hash(JSON.stringify([inboxId, actor, idempotencyKey]))

/** Die Nachrichten, die dieser Rechner unter diesen Schlüsseln veröffentlichte oder zu veröffentlichen begann. */
export function publishedUnder(
  journal: Pick<InboxJournal, 'lines'>,
  hash: Sha256OfText,
  requests: readonly Keyed[]
): { value: ReadonlySet<string> } | JournalRefusal {
  const state = restorePublications(journal)
  if ('reason' in state) return state
  const rows = requests.flatMap((request) => state.records.get(keyOf(request, hash))?.row ?? [])
  return { value: new Set(rows.map(({ messageId }) => messageId)) }
}

function reserve(input: Command, index: Index, hash: Sha256OfText) {
  // Valibot ordnet alle Felder einschließlich der verschachtelten Objekte nach dem Schema.
  const content = hash(JSON.stringify(input))
  const key = keyOf(input, hash)
  const execution = input.executionId ? hash(JSON.stringify([input.inboxId, input.executionId])) : undefined
  const prior = index.records.get(key)
  if (prior && prior.row.content !== content) return undefined
  if (!prior && execution && index.terminals.has(execution)) return undefined
  const ids = prior?.row ?? {
    threadId: input.threadId ?? randomUUID(),
    messageId: randomUUID(),
    createdAt: new Date().toISOString()
  }
  const docs = publicationDocument(input, ids)
  const fingerprint = hash(messageText(docs.message))
  if (prior && fingerprint !== prior.row.fingerprint) return undefined
  const row: Reservation = prior?.row ?? {
    version: 1,
    kind: 'reserve',
    key,
    content,
    execution,
    terminal: input.terminal,
    ...ids,
    fingerprint
  }
  return { row, docs, prior }
}

// Ein eigener Journal-Port pro bestätigtem Stamm. Der Thread-Writer ordnet auch andere Schreibvorgänge ein.
export function createPublisher(hash: Sha256OfText) {
  const indices = new WeakMap<InboxJournal, Index | JournalRefusal>()
  async function persist(file: InboxJournal, index: Index, entry: Entry) {
    const saved = await file.append(JSON.stringify(entry))
    if ('reason' in saved) {
      // Bei unklarem Schreibstand darf erst ein erneut geöffnetes Journal weiterarbeiten.
      indices.set(file, saved)
      return saved
    }
    apply(index, entry)
  }
  return async (
    journal: InboxJournal,
    command: PublicationRequest,
    live: () => Promise<boolean>,
    save: Save,
    before?: BeforeReservation
  ): Promise<PublicationResult> => {
    const parsed = v.safeParse(publicationSchema, command)
    if (!parsed.success || (parsed.output.terminal && !parsed.output.executionId)) return { reason: 'invalid-fields' }
    if (!(await live())) return { reason: 'unauthorized' }
    const index = indices.get(journal) ?? restorePublications(journal)
    indices.set(journal, index)
    if ('reason' in index) return index
    const plan = reserve(parsed.output, index, hash)
    if (!plan) return { reason: 'conflict' }
    if (!plan.prior && before && !(await before(plan.row))) return { reason: 'unavailable' }
    return publish(journal, index, plan, live, save)
  }

  async function publish(
    journal: InboxJournal,
    index: Index,
    plan: NonNullable<ReturnType<typeof reserve>>,
    live: () => Promise<boolean>,
    save: Save
  ): Promise<PublicationResult> {
    const { row, docs, prior } = plan
    if (!prior) {
      const refusal = await persist(journal, index, row)
      if (refusal) return refusal
    }
    if (!(await live())) return { reason: 'unauthorized' }
    const result = await save(docs, prior?.published ? 'published' : prior ? 'recover' : 'new')
    if ('reason' in result) return result.reason === 'exists' ? { reason: 'conflict' } : result
    const { threadId, messageId, createdAt, fingerprint } = row
    if (!prior?.published) {
      if (!(await live())) return { reason: 'unauthorized' }
      const refusal = await persist(journal, index, { version: 1, kind: 'published', key: row.key, messageId })
      if (refusal) return refusal
    }
    return { ok: true, threadId, messageId, createdAt, fingerprint }
  }
}

export function terminalPublication(journal: InboxJournal, hash: Sha256OfText, inboxId: string, executionId: string) {
  const state = restorePublications(journal)
  if ('reason' in state) return
  const expected = hash(JSON.stringify([inboxId, executionId]))
  for (const { row, published } of state.records.values()) {
    if (published && row.terminal && row.execution === expected) return row
  }
}
