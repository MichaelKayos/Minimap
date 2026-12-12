import * as v from 'valibot'
import {
  deliverySchema,
  deliverySettingsSchema,
  defaultDeliverySettings,
  type Delivery
} from '../../shared/agent-inbox/delivery'
import { inboxIdSchema } from '../../shared/agent-inbox/model'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { parsedJson } from '../../shared/workflow/repo-config'
import type { InboxJournal, JournalRefusal, OpenInboxJournal } from '../ports/inbox-journal'

const clock = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const checkout = v.nullable(v.string())
const seed = v.object({ id: inboxIdSchema, checkout })
const recordSchema = v.object({
  ...deliverySchema.entries,
  correlationId: inboxIdSchema,
  responseId: inboxIdSchema,
  approvalId: v.optional(inboxIdSchema),
  fingerprint: v.string(),
  history: v.optional(v.array(v.object({ id: inboxIdSchema, fingerprint: v.string() })), []),
  checkout,
  delegated: v.boolean(),
  round: v.boolean(),
  approved: v.boolean(),
  firstStartedAt: v.optional(clock),
  runId: v.optional(inboxIdSchema)
})

const entrySchema = v.object({
  version: v.literal(1),
  deliveries: v.optional(v.array(recordSchema), []),
  seeds: v.optional(v.array(seed), []),
  archivedResponses: v.optional(v.array(inboxIdSchema)),
  settings: v.optional(deliverySettingsSchema),
  pausedThreads: v.optional(v.array(inboxIdSchema))
})

export type DeliveryRecord = v.InferOutput<typeof recordSchema>
type JournalEntry = v.InferOutput<typeof entrySchema>
type Changes = Omit<v.InferInput<typeof entrySchema>, 'version'>
type Seed = v.InferOutput<typeof seed>

function decodeEntry(line: string) {
  return v.safeParse(entrySchema, parsedJson(line))
}

/** Auch ersetzte Runden gehören weiter zur Inbox. Die Journalzeile ist die Quelle. */
export async function inspectSessionIds(
  lines: AsyncIterable<string>,
  remember: (id: SessionId) => void
): Promise<void> {
  for await (const line of lines) {
    const decoded = decodeEntry(line)
    if (!decoded.success) continue
    for (const row of decoded.output.deliveries) if (row.sessionId) remember(row.sessionId)
  }
}

export class DeliveryJournal {
  readonly sessionIds = new Set<SessionId>()
  readonly deliveries = new Map<string, DeliveryRecord>()
  readonly seeds = new Map<string, Seed>()
  readonly archivedResponses = new Set<string>()
  settings = defaultDeliverySettings
  pausedThreads: string[] = []
  available = true

  private readonly file: InboxJournal
  private readonly remember: (id: SessionId) => void

  constructor(file: InboxJournal, remember: (id: SessionId) => void) {
    this.file = file
    this.remember = remember
  }

  private apply(entry: JournalEntry): void {
    for (const id of entry.archivedResponses ?? []) this.archivedResponses.add(id)
    for (const seed of entry.seeds) this.seeds.set(seed.id, seed)
    for (const row of entry.deliveries) {
      this.deliveries.set(row.id, row)
      if (!row.sessionId || this.sessionIds.has(row.sessionId)) continue
      this.sessionIds.add(row.sessionId)
      this.remember(row.sessionId)
    }
    this.settings = entry.settings ?? this.settings
    this.pausedThreads = entry.pausedThreads ?? this.pausedThreads
  }

  recover(): boolean {
    for (const line of this.file.lines) {
      const decoded = decodeEntry(line)
      if (!decoded.success) return false
      this.apply(decoded.output)
    }
    return true
  }

  /** Eine Reservierung ist erst nach dem Synchronisieren der Zeile sichtbar. */
  async append(change: Changes): Promise<boolean> {
    if (!this.available) return false
    const entry = v.safeParse(entrySchema, { version: 1, ...change })
    if (!entry.success) return false
    const durable = await this.file.append(JSON.stringify(entry.output))
    if ('reason' in durable) {
      this.available = false
      return false
    }
    this.apply(entry.output)
    return true
  }

  close(): Promise<void> {
    return this.file.close()
  }
}

export async function loadDeliveryJournal(
  open: OpenInboxJournal,
  root: AbsolutePath,
  remember: (id: SessionId) => void = () => {}
): Promise<DeliveryJournal | JournalRefusal> {
  const file = await open(root)
  if ('reason' in file) return file
  const journal = new DeliveryJournal(file, remember)
  if (journal.recover()) return journal
  await journal.close()
  return { reason: 'damaged' }
}
export function deliveryView(row: DeliveryRecord, text?: string): Delivery {
  const { id, threadId, messageId, recipient, status, reason, attempt, updatedAt, sessionId } = row
  return { id, threadId, messageId, recipient, status, reason, attempt, updatedAt, sessionId, text }
}

export function previousSession(row: DeliveryRecord, deliveries: Iterable<DeliveryRecord>): SessionId | undefined {
  let latest: DeliveryRecord | undefined
  for (const entry of deliveries) {
    if (
      entry.threadId !== row.threadId ||
      entry.recipient !== row.recipient ||
      entry.checkout !== row.checkout ||
      !entry.sessionId
    )
      continue
    if (!latest || latest.updatedAt <= entry.updatedAt) latest = entry
  }
  return latest?.sessionId
}
