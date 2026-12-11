import * as v from 'valibot'
import { deliverySchema, deliverySettingsSchema, defaultDeliverySettings } from '../../shared/agent-inbox/delivery'
import { inboxIdSchema } from '../../shared/agent-inbox/model'
import type { AbsolutePath } from '../../shared/brands'
import { parsedJson } from '../../shared/workflow/repo-config'
import type { InboxJournal, JournalRefusal, OpenInboxJournal } from '../ports/inbox-journal'

const clock = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const checkout = v.nullable(v.string())
const seed = v.object({ id: inboxIdSchema, checkout })
const recordSchema = v.object({
  ...deliverySchema.entries,
  correlationId: inboxIdSchema,
  responseId: inboxIdSchema,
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
  settings: v.optional(deliverySettingsSchema),
  pausedThreads: v.optional(v.array(inboxIdSchema))
})

export type DeliveryRecord = v.InferOutput<typeof recordSchema>
type JournalEntry = v.InferOutput<typeof entrySchema>
type Changes = Omit<v.InferInput<typeof entrySchema>, 'version'>
type Seed = v.InferOutput<typeof seed>

export class DeliveryJournal {
  readonly deliveries = new Map<string, DeliveryRecord>()
  readonly seeds = new Map<string, Seed>()
  settings = defaultDeliverySettings
  pausedThreads: string[] = []
  available = true

  private readonly file: InboxJournal

  constructor(file: InboxJournal) {
    this.file = file
  }

  private apply(entry: JournalEntry): void {
    for (const seed of entry.seeds) this.seeds.set(seed.id, seed)
    for (const row of entry.deliveries) this.deliveries.set(row.id, row)
    this.settings = entry.settings ?? this.settings
    this.pausedThreads = entry.pausedThreads ?? this.pausedThreads
  }

  recover(): boolean {
    for (const line of this.file.lines) {
      const decoded = v.safeParse(entrySchema, parsedJson(line))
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
  root: AbsolutePath
): Promise<DeliveryJournal | JournalRefusal> {
  const file = await open(root)
  if ('reason' in file) return file
  const journal = new DeliveryJournal(file)
  if (journal.recover()) return journal
  await journal.close()
  return { reason: 'damaged' }
}
