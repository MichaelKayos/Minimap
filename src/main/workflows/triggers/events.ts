/**
 * Was eine Aktivierung startet (architecture/129): Ein Ereignis des Katalogs weckt sie, die Prüfung entscheidet. Für
 * Kurzformen mit Zustand (Datei, Feature, Ticket, Git) ist das ein Vergleich mit dem gespeicherten Stempel, für den
 * Abschluss das Laufjournal, für `kind: 'event'` das Ereignis selbst (Schlüssel ist seine `id`). Derselbe Vergleich
 * läuft einmal beim Öffnen der Umgebung: Was geschah, während die App zu war, steht in keinem Ereignis.
 */
import { asObject } from '../../../shared/util/as-object'
import type { EventId } from '../../../shared/brands'
import type { CoreEvent } from '../../../shared/contract/events'
import { projectEvent } from '../../../shared/extension-api/event-view'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import { detects, scheduleDue, type Trigger, type ObservedWait } from '../../../shared/workflows/triggers'
import { carriesRun, wakes, wakesOf } from '../../../shared/workflows/trigger-events'
import type { Activation } from './storage'
import type { TriggerSources } from './sources'
import { ancestry, commitLineage } from './cycles'

function finished(all: WorkflowRun[], workflowId: string) {
  return all.filter(
    (run) => !run.testNodeId && run.definition.id === workflowId && run.checkpoints.at(-1)?.state.status === 'completed'
  )
}

export async function baseline(trigger: Trigger, source: TriggerSources, all: WorkflowRun[]) {
  const stamp = trigger.kind === 'git' || 'path' in trigger ? await source.read(trigger) : ''
  if (stamp === undefined) return undefined
  const completed = trigger.kind === 'completion' ? finished(all, trigger.workflowId).map((r) => r.runId) : []
  const next = trigger.kind === 'schedule' ? source.now() + trigger.minutes * 60000 : 0
  const cursor = source.latest?.()
  return { stamp, completed, next, ...(cursor ? { cursor } : {}) }
}

/** `promised`: ein Nachholtermin, den die Einstellung `bounded` oder ein Mensch zusagte. */
type Occurrence = { key: string; lineage: string[]; signal?: CoreEvent; promised?: true }
export type Update = { patch: Partial<Activation>; events: Occurrence[] }
/** Was ein Anlass ergibt: nichts, etwas, oder der Zustand ist gerade `unreadable` und wird später noch einmal gelesen. */
export type Found = Update | 'unreadable' | undefined

function completions(row: Activation, workflowId: string, all: WorkflowRun[]): Update | undefined {
  const fresh = finished(all, workflowId).filter((run) => !row.completed.includes(run.runId))
  if (!fresh.length) return undefined
  const events = fresh.flatMap((run) => {
    const lineage = ancestry(run, all, row.id)
    if (!lineage) return []
    return [{ key: run.runId, lineage }]
  })
  return { patch: { completed: [...row.completed, ...fresh.map((r) => r.runId)] }, events }
}

/** Die Termine eines Zeitplans; er bleibt an der Uhr. */
export function scheduled(
  row: Activation,
  source: TriggerSources,
  decision?: 'latest' | 'bounded' | 'skip'
): Update | undefined {
  const { trigger } = row
  if (trigger.kind !== 'schedule') return undefined
  // Die Zustimmung gilt nur für die gerade gezeigten Termine.
  const until = decision ? row.next + row.missed * trigger.minutes * 60000 - 1 : source.now()
  const due = scheduleDue({ ...trigger, missed: decision ?? trigger.missed }, row.next, until)
  if (!due.missed && due.next === row.next) return undefined
  const promised = due.late && (decision !== undefined || trigger.missed === 'bounded')
  return {
    patch: { next: due.next, missed: due.missed, status: due.missed ? 'waiting' : 'active' },
    events: due.times.map((time) => ({ key: String(time), lineage: [], ...(promised && { promised }) }))
  }
}

/**
 * Der eine Vergleich: der Zustand einer Kurzform gegen ihren Stempel, der Abschluss gegen das Laufjournal. Ein neuer
 * Stempel ist der Schlüssel des Starts, so starten ein nachgelesenes Ereignis und der Vergleich beim Öffnen für
 * dieselbe Änderung einen Lauf, nicht zwei. Ein eigener Commit (`commitLineage`) rückt den Stempel vor, startet aber
 * nichts.
 */
async function compare(row: Activation, source: TriggerSources, all: WorkflowRun[]): Promise<Found> {
  const { trigger } = row
  if (trigger.kind === 'completion') return completions(row, trigger.workflowId, all)
  if (trigger.kind !== 'git' && !('path' in trigger)) return undefined
  const stamp = await source.read(trigger)
  if (stamp === undefined) return 'unreadable'
  if (row.stamp === stamp) return undefined
  if (!detects(trigger.kind, row.stamp, stamp)) return { patch: { stamp }, events: [] }
  const lineage = trigger.kind === 'git' ? commitLineage(stamp, all, row.id) : []
  return { patch: { stamp }, events: lineage ? [{ key: stamp, lineage }] : [] }
}

/** Ob `id` nach dem Cursor kam; nach einem Neustart der App beginnt eine neue Startkennung. */
export function after(id: EventId, cursor: EventId | undefined) {
  if (!cursor) return true
  const [boot, number] = id.split(':')
  const [known, last] = cursor.split(':')
  return boot !== known || Number(number) > Number(last)
}

/**
 * Die Herkunftskette eines Ereignisses für `kind: 'event'`: Ereignisse der Läufe tragen ihren Lauf (`run`), der Commit
 * von `git.head-moved` steht im Laufjournal. `undefined`: Der Workflow würde sich selbst wieder starten, oder der Lauf
 * gehört einer anderen Umgebung (`workflow.*` nennt keine).
 */
function eventLineage(event: CoreEvent, all: WorkflowRun[], target: string): string[] | undefined {
  const payload = event.payload as Record<string, unknown>
  if (carriesRun(event.name)) {
    // Ein Lauf, der nicht in diesem Laufjournal steht, gehört einer anderen Umgebung.
    const run = all.find((item) => item.runId === payload['run'])
    return run ? ancestry(run, all, target) : undefined
  }
  if (event.name === 'git.head-moved' && typeof payload['to'] === 'string')
    return commitLineage(payload['to'], all, target)
  return []
}

/** Ein Ereignis für eine Aktivierung `kind: 'event'`: ein Start je passendem Ereignis, außer im Kreis. */
export function occurrence(row: Activation, event: CoreEvent, all: WorkflowRun[]): Occurrence[] {
  const lineage = eventLineage(event, all, row.id)
  return lineage ? [{ key: event.id, lineage, signal: event }] : []
}

/** Ob ein Ereignis eines Laufs (`run`) einen Lauf dieser Umgebung meint; andere Ereignisse ja. */
export function ownRun(event: CoreEvent, all: WorkflowRun[]) {
  if (!carriesRun(event.name)) return true
  const run = (event.payload as Record<string, unknown>)['run']
  return typeof run === 'string' && all.some((item) => item.runId === run)
}

/** Gleiche Eingangsprüfung für Live-Strom und Journal. Die Zyklusprüfung
 * eines Starts bleibt bei der Bildung der Herkunftskette. */
export function matchesEvent(
  source: TriggerSources,
  environment: string,
  trigger: Trigger | ObservedWait,
  cursor: EventId | undefined,
  event: CoreEvent,
  all: WorkflowRun[]
) {
  if (event.name === 'ticket.created') {
    if (!projectEvent('ticket.created', environment, event)) return false
    const latest = source.latest?.() ?? cursor
    if (latest && latest.split(':')[0] !== event.id.split(':')[0]) return false
  }
  // Eine mitgemeldete Kern-Umgebung darf auch ein ausdrückliches where nicht wechseln.
  if (!event.name.startsWith('ext.')) {
    const root = asObject(event.payload)['environment']
    if (root !== undefined && root !== environment) return false
  }
  return (
    source.accepts?.(event) !== false &&
    after(event.id, cursor) &&
    ownRun(event, all) &&
    wakes(event, wakesOf(trigger, environment))
  )
}

/** Ein Ereignis aus dem Strom: Es weckt, die Prüfung entscheidet; der Cursor rückt vor. */
export async function observe(
  row: Activation,
  event: CoreEvent,
  source: TriggerSources,
  all: WorkflowRun[]
): Promise<Found> {
  if (!matchesEvent(source, row.environment, row.trigger, row.cursor, event, all)) return undefined
  const cursor = { cursor: event.id }
  if (row.trigger.kind === 'event') return { patch: cursor, events: occurrence(row, event, all) }
  const update = await compare(row, source, all)
  if (update === 'unreadable') return update
  return { patch: { ...update?.patch, ...cursor }, events: update?.events ?? [] }
}

/** Einmal je Öffnen der Umgebung: den Zustand mit dem Stempel vergleichen; `kind: 'event'` liest nach (`replay.ts`). */
export async function catchUp(row: Activation, source: TriggerSources, all: WorkflowRun[]): Promise<Found> {
  const update = await compare(row, source, all)
  if (update === 'unreadable') return update
  const latest = source.latest?.()
  const cursor = latest && latest !== row.cursor ? { cursor: latest } : {}
  if (!update && !('cursor' in cursor)) return undefined
  return { patch: { ...update?.patch, ...cursor }, events: update?.events ?? [] }
}
