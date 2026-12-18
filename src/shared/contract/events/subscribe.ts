/**
 * Das Abo der Ereignisse des Katalogs (erweiterungen/14): `events.on(name, handler)`
 * in der Oberfläche (`window.minimap.events`) und im Erweiterungs-Host. Eigene
 * Ereignisse der Erweiterungen `ext.<id>.*` (erweiterungen/16) abonniert ein
 * Client genauso nach Namen; sie kommen auf einem Kanal, `events.extension`.
 * Die erste Anmeldung eines Namens meldet ihn dem Kern (`events.subscribe`); der
 * Kern schickt ihn ab dann über `evt` im Strom der Verbindung, bis ihr Bereich
 * endet (Schließen, Neuladen, Absturz). Abmelden wirkt nur hier: Der Kern hört
 * erst mit dem Bereich auf, Ereignisse sind selten (Q34).
 */
import * as v from 'valibot'
import { eventIdSchema, type EventId } from '../../brands'
import { CLIENT_KINDS, event, message, request } from '../define'
import type { Listen } from '../client'
import { extEventNameSchema, extEventSchema, isExtEventName, type ExtEvent, type ExtEventName } from './extension'
import { coreEventNames, type CoreEventName, type CoreEventOf } from './index'
import { sinceOutput } from './since'

/** Ein Name, den eine Verbindung abonnieren kann: aus dem Katalog des Kerns oder `ext.<id>.*`. */
export type EventName = CoreEventName | ExtEventName

/** So viele Namen nimmt eine Anmeldung höchstens. */
const SUBSCRIBE_NAMES = 200

/** Abo und Nachlesen der Ereignisse des Katalogs, für jede Art von Verbindung. */
export const events = {
  /** Die Nachricht, mit der eine Verbindung Namen des Katalogs abonniert. */
  subscribe: message('events.subscribe', {
    in: v.object({
      names: v.pipe(v.array(v.union([v.picklist(coreEventNames), extEventNameSchema])), v.maxLength(SUBSCRIBE_NAMES))
    }),
    reads: true,
    clients: CLIENT_KINDS
  }),
  /**
   * Die Quittung (erweiterungen/15): Der Client hat alles bis zum Ereignis `id`
   * verarbeitet. Wer zu viele offen hat, wird mit `slow-consumer` getrennt.
   */
  ack: message('events.ack', { in: v.object({ id: eventIdSchema }), reads: true, clients: CLIENT_KINDS }),
  /** Was nach dem Cursor kam, aus dem Journal (erweiterungen/15, `./since`). */
  since: request('events.since', {
    in: v.object({ cursor: eventIdSchema }),
    out: sinceOutput,
    reads: true,
    clients: CLIENT_KINDS
  }),
  /** Jedes eigene Ereignis einer Erweiterung (erweiterungen/16), für Verbindungen, die seinen Namen abonnierten. */
  extension: event('events.extension', extEventSchema, { clients: CLIENT_KINDS })
}

/** Die Antwort von `events.since`: Ereignisse nach dem Cursor, oder `expired`. */
type EventsSince = v.InferOutput<typeof sinceOutput>

/** Was ein Client von den Ereignissen des Katalogs sieht. */
export interface EventsApi {
  /** Meldet `handler` für das Ereignis `name` an; gibt das Abmelden zurück. */
  on<N extends CoreEventName>(name: N, handler: (event: CoreEventOf<N>) => void): () => void
  /** Ein eigenes Ereignis einer Erweiterung, `ext.<id>.<was-geschah>` (erweiterungen/16). */
  on(name: ExtEventName, handler: (event: ExtEvent) => void): () => void
  /**
   * Was nach dem Ereignis `cursor` kam, in der Reihenfolge, höchstens
   * `JOURNAL_PAGE` (`more`: ab dem letzten weiterlesen). `expired`: den Stand neu lesen.
   */
  since(cursor: EventId): Promise<EventsSince>
}

/** Die Einträge des Bereichs `events`, wie `createApi` sie baut. */
interface EventsArea {
  subscribe(input: { names: EventName[] }): void
  ack(input: { id: EventId }): void
  since(input: { cursor: EventId }): Promise<EventsSince>
}

/**
 * `events.on` über die Verteilung von `createApi` (`listen`) und die Nachricht
 * `subscribe`; `since` als Anfrage. Jedes Ereignis, das ankommt, wird quittiert
 * (`ack`), einmal je Runde mit der letzten `id`, nachdem alle Handler es hatten:
 * Ein Client, dessen Handler den Takt nicht halten, quittiert so spät und wird
 * vom Kern getrennt, statt Ereignisse zu verlieren.
 */
export function eventsApi(listen: Listen, area: EventsArea): EventsApi {
  const asked = new Set<EventName>()
  const heard = new Set<string>()
  let latest: EventId | undefined
  const acknowledge = (value: unknown): void => {
    const first = latest === undefined
    latest = (value as CoreEventOf<CoreEventName>).id
    if (!first) return
    queueMicrotask(() => {
      const id = latest
      latest = undefined
      if (id !== undefined) area.ack({ id })
    })
  }
  function on(name: EventName, handler: (event: never) => void): () => void {
    // Eigene Ereignisse teilen sich einen Kanal; der Handler bekommt nur die mit seinem Namen.
    const channel = isExtEventName(name) ? events.extension.channel : name
    if (!heard.has(channel)) {
      heard.add(channel)
      // Vor dem ersten Handler angemeldet und nie abgemeldet: Der Kern schickt den Namen, bis die Verbindung endet.
      listen(channel, acknowledge)
    }
    if (!asked.has(name)) {
      asked.add(name)
      area.subscribe({ names: [name] })
    }
    const deliver = handler as (event: unknown) => void
    return listen(channel, (value) => {
      if ((value as { name?: unknown }).name === name) deliver(value)
    })
  }
  return { since: (cursor) => area.since({ cursor }), on: on as EventsApi['on'] }
}
