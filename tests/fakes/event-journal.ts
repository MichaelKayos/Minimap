/**
 * Ersatz für den Port `EventJournal` (erweiterungen/15): hält die Ereignisse im
 * Speicher, in der Reihenfolge, und lässt wie der Adapter Tage fallen, die mehr
 * als 7 Tage (UTC) vor dem Tag des neuesten liegen. Die Grenze in Bytes kennt er
 * nicht. Besteht die Suite `tests/event-journal/conformance.ts`.
 */
import { JOURNAL_PAGE } from '@src/shared/contract/events/since'
import type { CoreEvent } from '@src/shared/contract/events'
import type { EventJournal } from '@src/main/ports/event-journal'

const DAY = 24 * 60 * 60 * 1000
const dayOf = (at: number): number => Math.floor(at / DAY)

export interface MemoryJournal extends EventJournal {
  /** Was das Journal gerade hält. */
  readonly events: CoreEvent[]
}

export function memoryJournal(): MemoryJournal {
  const events: CoreEvent[] = []
  let newest = Number.NEGATIVE_INFINITY
  return {
    events,
    deliver(event) {
      newest = Math.max(newest, dayOf(event.at))
      const kept = events.filter((known) => dayOf(known.at) > newest - 7)
      events.splice(0, events.length, ...kept, event)
    },
    async since(cursor, keep = () => true) {
      const index = cursor === undefined ? -1 : events.findIndex((event) => event.id === cursor)
      if (cursor !== undefined && index < 0) return { reason: 'expired' }
      const after = events.slice(index + 1).filter(keep)
      return { events: after.slice(0, JOURNAL_PAGE), more: after.length > JOURNAL_PAGE }
    },
    dispose() {}
  }
}
