/**
 * Ereignisse im Erweiterungs-Host mit Nachlesen (ADR 0027, Q34, erweiterungen/12): Alle Haupt-Teile hören über diese
 * eine Stelle (`on`), die je Name einmal beim Kern abonniert. Nach einer Trennung wegen `slow-consumer` gibt der Kern
 * dem neuen Host den Cursor des vorigen; `catchUp` liest damit über `events.since` nach und gibt jedes Ereignis den
 * Handlern, die es hören. Was live kommt, während nachgelesen wird, wartet und kommt danach, ohne Doppel: Ein
 * Ereignis, das nicht nach dem letzten nachgelesenen kommt, fällt weg.
 *
 * `expired` (der Cursor ist nicht mehr im Journal): Dann fehlt, was dazwischen war. Die Erweiterungen starteten mit dem
 * neuen Host ohnehin neu (`activate`) und lesen dort ihren Stand; mehr tut der Host nicht.
 */
import type { EventId } from '../shared/brands'
import type { CoreEvent } from '../shared/contract/events'
import type { EventsApi } from '../shared/contract/events/subscribe'
import { catchUp } from '../shared/extension-api/catch-up'

type Handler = (event: CoreEvent) => void

/** Die Nummer einer `id` (`<startkennung>:<nummer>`) im selben Start, sonst keine. */
function numberIn(id: EventId, boot: string): number | undefined {
  const [start, number] = id.split(':')
  return start === boot ? Number(number) : undefined
}

/** Ob `id` nach `cursor` kam; aus einem anderen Start gilt es als neu. */
function after(id: EventId, cursor: EventId): boolean {
  const boot = cursor.split(':')[0] ?? ''
  const [number, last] = [numberIn(id, boot), numberIn(cursor, boot)]
  return number === undefined || last === undefined || number > last
}

export interface HostEvents extends Pick<EventsApi, 'on' | 'since'> {
  /** Liest ab `cursor` nach und gibt jedes Ereignis den Handlern, die es hören. */
  catchUp(cursor: EventId): Promise<{ readonly cursor: EventId } | { readonly reason: 'expired' }>
}

export function hostEvents(events: EventsApi): HostEvents {
  const handlers = new Map<string, Set<Handler>>()
  /** Während nachgelesen wird: was live kam. */
  let waiting: CoreEvent[] | undefined
  /** Das zuletzt nachgelesene Ereignis: Was live nicht danach kommt, hatten die Handler schon. */
  let caughtUp: EventId | undefined

  const dispatch = (event: CoreEvent): void => {
    for (const handler of handlers.get(event.name) ?? []) handler(event)
  }
  const live = (event: CoreEvent): void => {
    if (waiting) return void waiting.push(event)
    if (!caughtUp || after(event.id, caughtUp)) dispatch(event)
  }

  function on(name: string, handler: Handler): () => void {
    let known = handlers.get(name)
    if (!known) {
      const created = new Set<Handler>()
      known = created
      handlers.set(name, created)
      ;(events.on as (name: string, handler: Handler) => () => void)(name, live)
    }
    known.add(handler)
    return () => void known.delete(handler)
  }

  return {
    on: on as EventsApi['on'],
    since: (cursor) => events.since(cursor),
    async catchUp(cursor) {
      waiting = []
      const read = await catchUp(events, cursor, dispatch)
      const arrived = waiting
      waiting = undefined
      caughtUp = 'reason' in read ? undefined : read.cursor
      for (const event of arrived) live(event)
      return read
    }
  }
}
