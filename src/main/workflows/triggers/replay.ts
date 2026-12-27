/**
 * Nachlesen aus dem Journal für `kind: 'event'` (architecture/129, workflows/74): was zum Auslöser passt und nach dem
 * Cursor der Aktivierung kam. Kennt das Journal den Cursor nicht mehr (`expired`), fehlt ein Stück; was es noch hält,
 * liest die Aktivierung trotzdem. Damit das selten geschieht, rückt der Cursor auch ohne Treffer vor (`createCursors`).
 */
import type { EventId } from '../../../shared/brands'
import type { CoreEvent } from '../../../shared/contract/events'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import { after, catchUp, matchesEvent, occurrence, type Update } from './events'
import type { TriggerSources } from './sources'
import type { Activation, createActivations } from './storage'

/** So viele Seiten passender Ereignisse liest eine Aktivierung höchstens. */
const REPLAY_PAGES = 20

type Since = NonNullable<TriggerSources['since']>
type Keep = (event: CoreEvent) => boolean
interface Read {
  found: CoreEvent[]
  /** Das letzte Ereignis, bis zu dem gelesen ist, auch ein unpassendes. */
  last: EventId | undefined
}

/** Alle Seiten ab `cursor`; überlappen sie, zählt jedes Ereignis einmal. */
async function pages(since: Since, start: EventId | undefined, keep: Keep): Promise<Read | { reason: 'expired' }> {
  const found = new Map<EventId, CoreEvent>()
  let cursor = start
  for (let page = 0; page < REPLAY_PAGES; page++) {
    let seen: EventId | undefined
    const result = await since(cursor, (event) => {
      seen = event.id
      return keep(event)
    })
    if ('reason' in result) return result
    for (const event of result.events) found.set(event.id, event)
    const end = result.events.at(-1)?.id
    if (!result.more || !end || end === cursor) return { found: [...found.values()], last: seen ?? end ?? cursor }
    cursor = end
  }
  return { found: [...found.values()], last: cursor }
}

/**
 * Was das Journal ohne den Cursor noch hält. Fehlt er nur am Ende (Absturz des Systems), stehen Ereignisse von vor ihm
 * noch darin: Alles bis zu einem solchen, vor dem Einschalten oder mit einem Lauf im Journal ist schon behandelt.
 */
async function rest(row: Activation, since: Since, wanted: Keep, all: readonly WorkflowRun[]) {
  const started = new Set(all.map(({ occurrence: known }) => known?.key))
  const open = new Set<EventId>()
  const read = await pages(since, undefined, (event) => {
    if (!after(event.id, row.cursor)) {
      open.clear()
      return false
    }
    if (event.at < (row.since ?? 0) || started.has(event.id) || !wanted(event)) return false
    open.add(event.id)
    return true
  })
  if ('reason' in read) return undefined
  return { ...read, found: read.found.filter(({ id }) => open.has(id)) }
}

/**
 * Nachlesen beim Öffnen über den Cursor (`events.since`). Ohne Cursor springt er auf das neueste Ereignis, und es
 * startet nichts, weil diese Art keinen Zustand zum Vergleichen hat; ebenso, wenn das Journal nichts mehr hält.
 */
async function replay(row: Activation, source: TriggerSources, all: WorkflowRun[]): Promise<Update | undefined> {
  const latest = source.latest?.()
  const { trigger, environment } = row
  const wanted: Keep = (event) => matchesEvent(source, environment, trigger, row.cursor, event, all)
  const { since } = source
  let read: Read | undefined
  if (row.cursor && since) {
    const known = await pages(since, row.cursor, wanted)
    if ('reason' in known) {
      if (trigger.kind === 'event' && trigger.event === 'ticket.created') source.refreshTickets?.()
      read = await rest(row, since, wanted, all)
    } else read = known
  }
  const cursor = read?.last ?? latest
  const events = (read?.found ?? []).flatMap((event) => occurrence(row, event, all))
  if (!cursor || (cursor === row.cursor && !events.length)) return undefined
  return { patch: { cursor }, events }
}

/** Was beim Öffnen aufzuholen ist: ein Ereignis aus dem Journal, bei jeder anderen Art der Vergleich mit dem Stempel. */
export const caughtUp = (row: Activation, source: TriggerSources, all: WorkflowRun[]) =>
  row.trigger.kind === 'event' ? replay(row, source, all) : catchUp(row, source, all)

/** Höchstens so oft schreibt der Cursor ohne Treffer; das Journal hält Ereignisse Tage, nicht Stunden. */
const HOUR = 60 * 60_000

/** Rückt den Cursor auch ohne Treffer vor: Sonst fiele er nach Tagen ohne passendes Ereignis aus dem Journal. */
export function createCursors(storage: Pick<ReturnType<typeof createActivations>, 'read' | 'replace'>) {
  let seen: EventId | undefined
  let written = Number.NEGATIVE_INFINITY
  return {
    /** Jede Aktivierung hat dieses Ereignis und alle davor übernommen. */
    settled: (id: EventId) => void (seen = id),
    advance(now: number) {
      if (!seen || now - written < HOUR) return
      written = now
      for (const row of storage.read()?.entries ?? []) {
        const behind = row.status === 'active' && row.trigger.kind === 'event' && after(seen, row.cursor)
        if (behind && seen !== row.cursor) storage.replace(row, { cursor: seen })
      }
    }
  }
}
