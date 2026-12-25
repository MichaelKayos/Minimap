import { createHash } from 'node:crypto'
import { migrationHash } from '../../shared/agent-inbox/migration'
import * as v from 'valibot'
import {
  chainRuleSchema,
  type ChainRule,
  deliverySchema,
  deliverySettingsSchema,
  defaultDeliverySettings,
  type Delivery
} from '../../shared/agent-inbox/delivery'
import { inboxIdSchema } from '../../shared/agent-inbox/model'
import { profileIdSchema } from '../../shared/agent-profiles/model'
import type { AbsolutePath, SessionId } from '../../shared/brands'
import { instanceId } from '../../shared/sessions/provider-target'
import { parsedJson } from '../../shared/workflow/repo-config'
import type { InboxJournal, JournalRefusal, OpenDeliveryJournal } from '../ports/inbox-journal'

const clock = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const checkout = v.nullable(v.string())
const seed = v.object({ id: inboxIdSchema, checkout })
const recordSchema = v.object({
  ...deliverySchema.entries,
  correlationId: inboxIdSchema,
  responseId: inboxIdSchema,
  task: v.optional(v.string()),
  starts: v.optional(v.array(clock)),
  /** Seit wann die Nachricht wartet; das Ruhefenster der Bündel zählt ab hier. */
  receivedAt: v.optional(clock),
  /** Versuche, die ein Bündel in derselben Kette schon zählt. */
  uncounted: v.optional(clock),
  approvalId: v.optional(inboxIdSchema),
  fingerprint: v.string(),
  history: v.optional(v.array(v.object({ id: inboxIdSchema, fingerprint: v.string() })), []),
  checkout,
  delegated: v.boolean(),
  round: v.boolean(),
  approved: v.boolean(),
  /** Der Nutzer führt am Limit ohne Zeitpunkt trotzdem aus (mehrere-konten/08); bis zur nächsten Entscheidung am Auftrag. */
  limitLifted: v.optional(v.boolean()),
  firstStartedAt: v.optional(clock),
  managed: v.optional(
    v.object({
      inboxId: inboxIdSchema,
      // Der Koordinator bindet Branch und Commit. Das V1-Lesemodell behält separat den rohen HEAD.
      checkout: v.optional(checkout),
      revision: clock,
      profileHash: v.string(),
      origin: v.picklist(['verified', 'approval'])
    })
  ),
  runId: v.optional(inboxIdSchema),
  /**
   * Was mit `sessionId` nicht geht (agent-inbox/61): `pending`, der Anbieter hat sie noch nicht bestätigt; `ended`, er hat
   * sie nach dem Turn verworfen. Ohne Angabe lässt sie sich fortsetzen, auch bei Zeilen von früher.
   */
  sessionState: v.optional(v.picklist(['pending', 'ended'])),
  /** Das Konto von Claude, in dem die Session läuft (mehrere-konten/08); ohne Angabe das erste. */
  account: v.optional(instanceId)
})

const migration = v.strictObject({
  token: migrationHash,
  previous: migrationHash,
  ids: v.array(inboxIdSchema),
  checksum: migrationHash
})

function checksum(token: string, previous: string, ids: string[]): string {
  return createHash('sha256')
    .update(JSON.stringify([token, previous, ids]))
    .digest('hex')
}

const entrySchema = v.object({
  version: v.picklist([1, 2]),
  migration: v.optional(migration),
  deliveries: v.optional(v.array(recordSchema), []),
  seeds: v.optional(v.array(seed), []),
  archivedResponses: v.optional(v.array(inboxIdSchema)),
  settings: v.optional(deliverySettingsSchema),
  chain: v.optional(chainRuleSchema),
  pausedAgents: v.optional(v.array(profileIdSchema)),
  pausedThreads: v.optional(v.array(inboxIdSchema))
})

export type DeliveryRecord = v.InferOutput<typeof recordSchema>
type JournalEntry = v.InferOutput<typeof entrySchema>
type Changes = Omit<v.InferInput<typeof entrySchema>, 'version' | 'migration'>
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

// Auch beim Verlust beider Anspruchsdateien darf der Desktop denselben
// Auftrag nicht unter einer neuen Zustellungs-ID erneut ausführen.
export function priorDeliveries(lines: readonly string[]) {
  const rows = new Map<string, DeliveryRecord>()
  for (const line of lines) {
    const parsed = decodeEntry(line)
    if (!parsed.success) return
    for (const row of parsed.output.deliveries) if (row.managed) rows.set(row.id, row)
  }
  return rows.values()
}
export class DeliveryJournal {
  readonly sessionIds = new Set<SessionId>()
  readonly deliveries = new Map<string, DeliveryRecord>()
  readonly seeds = new Map<string, Seed>()
  readonly archivedResponses = new Set<string>()
  readonly chains = new Map<string, ChainRule>()
  pausedAgents: string[] = []
  settings = defaultDeliverySettings
  pausedThreads: string[] = []
  available = true
  private readonly hash = createHash('sha256')
  private checkpoint: string | undefined
  private blank = true

  get migrated() {
    return this.checkpoint
  }
  get empty() {
    return this.blank
  }
  digest(): string {
    return this.hash.copy().digest('hex')
  }

  async backup(token: string, documents: readonly { entry: string; text: string }[]): Promise<boolean> {
    return this.file.backup?.(token, documents, this.digest()) ?? false
  }

  async upgrade(token: string, ids: string[]): Promise<boolean> {
    if (this.checkpoint || !this.available) return false
    const previous = this.digest()
    return this.write({ version: 2, migration: { token, previous, ids, checksum: checksum(token, previous, ids) } })
  }

  private readonly file: InboxJournal
  private readonly remember: (id: SessionId) => void

  constructor(file: InboxJournal, remember: (id: SessionId) => void) {
    this.file = file
    this.remember = remember
  }

  private validMigration(entry: JournalEntry): boolean {
    const marker = entry.migration
    if (!marker) return entry.version === (this.checkpoint ? 2 : 1)
    if (entry.version !== 2 || this.checkpoint || marker.previous !== this.digest()) return false
    if (
      entry.deliveries.length ||
      entry.seeds.length ||
      entry.chain ||
      entry.pausedAgents ||
      entry.settings ||
      entry.pausedThreads ||
      entry.archivedResponses
    )
      return false
    return marker.checksum === checksum(marker.token, marker.previous, marker.ids)
  }

  private apply(entry: JournalEntry, line: string): void {
    this.hash.update(line + '\n')
    this.blank = false
    if (entry.migration) {
      this.checkpoint = entry.migration.token
      // Vorhandene Dateien bleiben lesbar, begründen aber keine neue Zustellung.
      for (const id of entry.migration.ids) this.archivedResponses.add(id)
    }
    for (const id of entry.archivedResponses ?? []) this.archivedResponses.add(id)
    for (const seed of entry.seeds) this.seeds.set(seed.id, seed)
    for (const row of entry.deliveries) {
      this.deliveries.set(row.id, row)
      if (!row.sessionId || this.sessionIds.has(row.sessionId)) continue
      this.sessionIds.add(row.sessionId)
      this.remember(row.sessionId)
    }
    if (entry.chain) this.chains.set(entry.chain.correlationId, entry.chain)
    this.pausedAgents = entry.pausedAgents ?? this.pausedAgents
    this.settings = entry.settings ?? this.settings
    this.pausedThreads = entry.pausedThreads ?? this.pausedThreads
  }

  recover(): boolean {
    for (const line of this.file.lines) {
      const decoded = decodeEntry(line)
      if (!decoded.success || !this.validMigration(decoded.output)) return false
      this.apply(decoded.output, line)
    }
    return true
  }

  /** Eine Reservierung ist erst nach dem Synchronisieren der Zeile sichtbar. */
  async append(change: Changes): Promise<boolean> {
    if (!this.available) return false
    return this.write({ version: this.checkpoint ? 2 : 1, ...change })
  }

  private async write(change: v.InferInput<typeof entrySchema>): Promise<boolean> {
    const entry = v.safeParse(entrySchema, change)
    if (!entry.success) return false
    const line = JSON.stringify(entry.output)
    const durable = await this.file.append(line, entry.output.migration?.previous)
    if ('reason' in durable) {
      this.available = false
      return false
    }
    this.apply(entry.output, line)
    return true
  }

  close(): Promise<void> {
    return this.file.close()
  }
}

export async function loadDeliveryJournal(
  open: OpenDeliveryJournal,
  root: AbsolutePath,
  remember: (id: SessionId) => void = () => {}
): Promise<DeliveryJournal | JournalRefusal | { reason: 'busy' }> {
  const file = await open(root)
  if ('reason' in file) return file
  const journal = new DeliveryJournal(file, remember)
  if (journal.recover()) return journal
  await journal.close()
  return { reason: 'damaged' }
}
export function deliveryView(row: DeliveryRecord, text?: string): Delivery {
  const { id, threadId, messageId, recipient, status, reason, attempt, updatedAt } = row
  return {
    correlationId: row.correlationId,
    sender: row.sender,
    origin: row.managed?.origin ?? 'legacy',
    startedAt: row.firstStartedAt,
    resultId: row.responseId,
    id,
    threadId,
    messageId,
    recipient,
    status,
    reason,
    attempt,
    updatedAt,
    sessionId: row.sessionState === 'ended' ? undefined : row.sessionId,
    text,
    bundle: row.bundle,
    blockedBy: reason === 'recipient-busy' ? row.blockedBy : undefined,
    ...(row.managed ? { coordinated: true } : {})
  }
}

/** Wann der Auftrag zuletzt lief; `updatedAt` ändert sich auch ohne Lauf, etwa beim Abbrechen. */
const lastStart = ({ starts, firstStartedAt, updatedAt }: DeliveryRecord) =>
  Math.max(starts?.at(-1) ?? 0, firstStartedAt ?? 0) || updatedAt

/**
 * Die Session, die ein Auftrag fortsetzt, mit ihrem Konto. Allein der zuletzt gestartete Auftrag desselben Gesprächs
 * entscheidet: Endete er ohne bestätigte Session, ist auch eine ältere verloren, und der nächste beginnt neu.
 */
export function previousSession(row: DeliveryRecord, deliveries: Iterable<DeliveryRecord>) {
  let latest: DeliveryRecord | undefined
  for (const entry of deliveries) {
    if (
      Boolean(entry.managed) !== Boolean(row.managed) ||
      entry.threadId !== row.threadId ||
      entry.recipient !== row.recipient ||
      entry.checkout !== row.checkout ||
      entry.attempt === 0
    )
      continue
    if (!latest || lastStart(latest) <= lastStart(entry)) latest = entry
  }
  if (!latest?.sessionId || latest.sessionState) return undefined
  return { sessionId: latest.sessionId, account: latest.account }
}
