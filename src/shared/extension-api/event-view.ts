/**
 * Lesesicht für Anzeigen und deklarative Pakete (ADR 0040). Der Host bindet beim
 * Erzeugen genau einen Katalogeintrag und die Umgebung. Die Freigabe gilt für den
 * ganzen geprüften Eintrag einschließlich seiner Verweise, sonst entfällt er.
 * Nur das Ergebnis dieser Funktion darf die Anzeige erreichen.
 */
import * as v from 'valibot'
import type { EventId } from '../brands'
import { coreEventEntry, type CoreEventName, type CoreEventOf } from '../contract/events'
import type { EventsApi } from '../contract/events/subscribe'
import { isRecord } from '../util/as-object'
import { catchUp } from './catch-up'

export function projectEvent<N extends CoreEventName>(name: N, environment: string, raw: unknown) {
  const read = v.safeParse(coreEventEntry(name).value, raw)
  if (!read.success) return
  const { payload } = read.output
  return isRecord(payload) && payload['environment'] === environment ? read.output : undefined
}

export function eventView<N extends CoreEventName>(
  source: Pick<EventsApi, 'on' | 'since'>,
  name: N,
  environment: string,
  allowed: (event: CoreEventOf<N>) => boolean
) {
  function project(raw: unknown) {
    const event = projectEvent(name, environment, raw)
    if (event && allowed(event)) return event
  }

  return Object.freeze({
    on(handler: (event: CoreEventOf<N>) => void) {
      return source.on(name, (raw) => {
        const event = project(raw)
        if (event) handler(event)
      })
    },
    async since(cursor: EventId) {
      const events: CoreEventOf<N>[] = []
      const read = await catchUp(source, cursor, (raw) => {
        const event = project(raw)
        if (event) events.push(event)
      })
      // Ein Entzug während des Nachlesens betrifft auch die vorigen Seiten.
      if ('reason' in read) return { reason: 'expired' } as const
      return { events: events.filter(allowed) }
    }
  })
}
