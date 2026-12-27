/**
 * Die Datei `interactions.json` als Daten (agent-driven-interactions/06, 17):
 *
 * ```
 * { format: 2, fileLosses?: [ms], environments: { <Umgebung>: {
 *     interactions: { <interactionId>: {
 *       revisions: [{ interaction, view, savedAt }], versions: [Fassung], outbox: [Auftrag] } },
 *     quarantine: [{ kind, key, at, data }] } } }
 * ```
 *
 * Format 1 (vor Ticket 17) hatte keine `versions`: Die Historie entsteht dann aus den gemerkten Ständen,
 * eine Fassung je Version in der Folge der Stände. Geschrieben wird immer Format 2. Eine unlesbare Fassung
 * kommt als `revision` in die Quarantäne; die übrigen bleiben, die gezeigte ergänzt der gültige Stand.
 *
 * Eine erledigte Interaktion fällt nach der Frist des Ports weg (`settledLongAgo`).
 *
 * Jeder Stand und jeder Auftrag wird einzeln geprüft. Was nicht passt, kommt
 * mit seinen Daten in die Quarantäne der Umgebung und gilt als benannter
 * Verlust; der letzte gültige Stand bleibt lesbar. Ein Auftrag verweist nur
 * auf ein Ereignis dieses Stands, er trägt keine eigene Kopie.
 */
import * as v from 'valibot'
import { readCheckpointView, readStoredInteraction } from '../../../shared/interactions/checkpoint'
import { counterSchema, interactionEventIdSchema, interactionIdSchema } from '../../../shared/interactions/ids'
import type { Interaction } from '../../../shared/interactions/interaction'
import { isRecord } from '../../../shared/util/as-object'
import {
  boundedVersions,
  readStoredVersion,
  withVersion,
  type StoredVersion
} from '../../../shared/interactions/versions'
import {
  settledLongAgo,
  type DeliveryJob,
  type Loss,
  type PendingDelivery,
  type Restored
} from '../../ports/interaction-store'

/** Die Fassung des Inhalts; eine höhere schrieb eine neuere App, die Datei bleibt dann unberührt. */
export const FORMAT = 2
/** So viele Stände je Interaktion bleiben, damit ein unlesbarer neuester auf einen älteren zurückfällt. */
const MAX_REVISIONS = 3
/** So viele isolierte Einträge je Umgebung und Verluste der ganzen Datei bleiben; ältere fallen weg. */
const MAX_QUARANTINE = 100
const MAX_FILE_LOSSES = 20

const time = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
export const recipientSchema = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))

const jobSchema = v.strictObject({
  interactionId: interactionIdSchema,
  eventId: interactionEventIdSchema,
  sequence: counterSchema,
  recipient: recipientSchema,
  state: v.picklist(['stored', 'delivered']),
  attempts: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  storedAt: time,
  lastAttemptAt: v.optional(time),
  deliveredAt: v.optional(time)
})

const LOSS_KINDS = ['file', 'interaction', 'revision', 'job'] as const
const quarantinedSchema = v.strictObject({
  kind: v.picklist(LOSS_KINDS),
  key: v.pipe(v.string(), v.maxLength(64)),
  at: time,
  data: v.optional(v.unknown())
})

const revisionFrame = v.strictObject({ interaction: v.unknown(), view: v.unknown(), savedAt: time })
/** Die Hülle eines Eintrags; Stände und Aufträge prüft danach jeder für sich. */
const recordFrame = v.object({
  revisions: v.array(v.unknown()),
  versions: v.optional(v.array(v.unknown())),
  outbox: v.array(v.unknown())
})
const listSchema = v.array(v.unknown())

/** Ein isolierter Teil mit seinen Daten, wie er in der Datei steht. */
interface Quarantined extends Loss {
  data?: unknown
}

export interface StoredRecord {
  /** Gültige Stände, der neueste zuletzt. */
  revisions: Restored[]
  /** Die gemerkten Fassungen, die älteste zuerst (Ticket 17); die gezeigte steht immer darin. */
  versions: StoredVersion[]
  outbox: DeliveryJob[]
}

export interface EnvironmentState {
  records: Map<string, StoredRecord>
  quarantine: Quarantined[]
}

export interface StoreDocument {
  environments: Record<string, unknown>
  fileLosses: number[]
  /** `environments`, wenn es kein Objekt war; es kommt in die Quarantäne der nächsten geschriebenen Umgebung. */
  stray?: unknown
}

/** Der Inhalt der Datei; `newer`, wenn eine neuere Fassung ihn schrieb. */
export function readDocument(content: unknown): StoreDocument | 'newer' {
  if (!isRecord(content)) return { environments: {}, fileLosses: [] }
  const { format, environments, fileLosses } = content
  if (typeof format === 'number' && format > FORMAT) return 'newer'
  return {
    environments: isRecord(environments) ? environments : {},
    fileLosses: v.is(v.array(time), fileLosses) ? fileLosses : [],
    ...(environments !== undefined && !isRecord(environments) && { stray: environments })
  }
}

function readRevision(key: string, raw: unknown): Restored | undefined {
  const frame = v.safeParse(revisionFrame, raw)
  if (!frame.success) return undefined
  const interaction = readStoredInteraction(frame.output.interaction)
  const view = readCheckpointView(frame.output.view)
  return interaction && view && interaction.id === key
    ? { interaction, view, savedAt: frame.output.savedAt }
    : undefined
}

/** Ein Auftrag, der auf ein Ereignis des gültigen Stands zeigt. */
function readJob(key: string, raw: unknown, latest: Interaction): DeliveryJob | undefined {
  const read = v.safeParse(jobSchema, raw)
  if (!read.success) return undefined
  const { lastAttemptAt, deliveredAt, ...job } = read.output
  if (job.interactionId !== key || latest.events[job.sequence - 1]?.eventId !== job.eventId) return undefined
  return {
    ...job,
    ...(lastAttemptAt !== undefined && { lastAttemptAt }),
    ...(deliveredAt !== undefined && { deliveredAt })
  }
}

function readRecord(key: string, raw: unknown, at: number): { record?: StoredRecord; lost: Quarantined[] } {
  const lose = (kind: Loss['kind'], data: unknown): Quarantined => ({ kind, key: key.slice(0, 64), at, data })
  const frame = v.safeParse(recordFrame, raw)
  if (!v.is(interactionIdSchema, key) || !frame.success) return { lost: [lose('interaction', raw)] }
  const { revisions: storedRevisions, versions: storedVersions, outbox: storedOutbox } = frame.output
  const lost: Quarantined[] = []
  const revisions: Restored[] = []
  for (const item of storedRevisions) {
    const revision = readRevision(key, item)
    if (revision) revisions.push(revision)
    else lost.push(lose('revision', item))
  }
  const latest = revisions.at(-1)
  if (!latest) return { lost: [lose('interaction', raw)] }
  const outbox: DeliveryJob[] = []
  for (const item of storedOutbox) {
    const job = readJob(key, item, latest.interaction)
    if (job) outbox.push(job)
    else lost.push(lose('job', item))
  }
  const versions = historyOf(storedVersions, revisions, (item) => lost.push(lose('revision', item)))
  return { record: { revisions, versions, outbox }, lost }
}

/**
 * Die Historie eines Eintrags: gespeichert (Format 2) oder aus den Ständen (Format 1), in der Folge der Fassungen;
 * eine Fassung, die nur ein Stand kennt, ergänzt er.
 */
function historyOf(
  stored: readonly unknown[] | undefined,
  revisions: readonly Restored[],
  lose: (item: unknown) => void
): StoredVersion[] {
  let versions: StoredVersion[] = []
  for (const item of stored ?? []) {
    const version = readStoredVersion(item)
    if (version && !versions.some((known) => known.version === version.version)) versions.push(version)
    else lose(item)
  }
  for (const { interaction, savedAt } of revisions) versions = withVersion(versions, interaction, savedAt)
  return boundedVersions([...versions].sort((a, b) => a.version - b.version))
}

/** Die gültigen Einträge einer Umgebung (nur ein eigener Schlüssel); was nicht passt, steht danach in `quarantine`. */
export function readEnvironment(document: StoreDocument, environment: string, at: number): EnvironmentState {
  const raw = Object.hasOwn(document.environments, environment) ? document.environments[environment] : undefined
  const state = readEntry(raw, at)
  if (document.stray === undefined) return state
  return { ...state, quarantine: [...state.quarantine, { kind: 'file', key: '', at, data: document.stray }] }
}

function readEntry(raw: unknown, at: number): EnvironmentState {
  const entry = isRecord(raw) ? raw : {}
  const kept = v.safeParse(listSchema, entry['quarantine'])
  const quarantine: Quarantined[] = kept.success
    ? kept.output.filter((item): item is Quarantined => v.is(quarantinedSchema, item))
    : []
  // Ein Eintrag, der kein Objekt ist, wird beim nächsten Schreiben ersetzt: Seine Daten bleiben in der Quarantäne.
  if (raw !== undefined && !isRecord(raw)) quarantine.push({ kind: 'interaction', key: '', at, data: raw })
  const records = new Map<string, StoredRecord>()
  const interactions = entry['interactions']
  if (interactions !== undefined && !isRecord(interactions))
    quarantine.push({ kind: 'interaction', key: '', at, data: interactions })
  for (const [key, value] of Object.entries(isRecord(interactions) ? interactions : {})) {
    const { record, lost } = readRecord(key, value, at)
    quarantine.push(...lost)
    // Eine längst erledigte Interaktion fehlt beim Lesen und damit im nächsten Schreiben.
    const latest = record?.revisions.at(-1)
    if (record && latest && !settledLongAgo(latest, record.outbox, at)) records.set(key, record)
  }
  return { records, quarantine }
}

/** Die Einträge einer Umgebung zum Schreiben. */
export function writeEnvironment(state: EnvironmentState): Record<string, unknown> {
  const interactions = Object.fromEntries(
    [...state.records].map(([key, record]) => [
      key,
      { revisions: record.revisions.slice(-MAX_REVISIONS), versions: record.versions, outbox: record.outbox }
    ])
  )
  return { interactions, quarantine: state.quarantine.slice(-MAX_QUARANTINE) }
}

export const boundedFileLosses = (losses: number[]): number[] => losses.slice(-MAX_FILE_LOSSES)

/** Die benannten Verluste: zuerst die der ganzen Datei, dann die der Umgebung. */
export function lossesOf(document: StoreDocument, state: EnvironmentState): Loss[] {
  const file = document.fileLosses.map((at): Loss => ({ kind: 'file', key: '', at }))
  return [...file, ...state.quarantine.map(({ kind, key, at }) => ({ kind, key, at }))]
}

/** Die ausstehenden Aufträge mit ihrem Ereignis, in der Folge ihrer Speicherung. */
export function pendingOf(state: EnvironmentState): PendingDelivery[] {
  const pending = [...state.records.values()].flatMap(({ revisions, outbox }) => {
    const events = revisions.at(-1)?.interaction.events ?? []
    return outbox.flatMap((job) => {
      const event = events[job.sequence - 1]
      return job.state === 'stored' && event ? [{ job, event }] : []
    })
  })
  return pending.sort((a, b) => a.job.storedAt - b.job.storedAt)
}
