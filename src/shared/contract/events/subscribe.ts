/**
 * Das Abo der Ereignisse des Katalogs (erweiterungen/14): `events.on(name, handler)`
 * in der Oberfläche (`window.minimap.events`) und im Erweiterungs-Host. Eigene
 * Ereignisse der Erweiterungen `ext.<id>.*` (erweiterungen/16) abonniert ein
 * Client genauso nach Namen; sie kommen auf einem Kanal, `events.extension`.
 * Die erste Anmeldung eines Namens meldet ihn dem Kern (`events.subscribe`); der
 * Kern schickt ihn ab dann über `evt` im Strom der Verbindung, bis ihr Bereich
 * endet (Schließen, Neuladen, Absturz). Abmelden wirkt nur hier: Der Kern hört
 * erst mit dem Bereich auf, Ereignisse sind selten (Q34).
 *
 * Ein Ereignis einer Kern-Erweiterung, die gerade nicht läuft (abgeschaltet,
 * fehlgeschlagen, „braucht X“), nennt die Antwort mit Grund (`refused: not-running`,
 * architecture/123), statt still zu schweigen. Das Abo gilt trotzdem: Läuft sie
 * wieder, kommen ihre Ereignisse ohne neue Anmeldung (architecture/124).
 *
 * Mit `where` (architecture/124, `./where.ts`) filtert der Kern vor dem Versand;
 * `on` filtert dieselben Felder noch einmal je Handler, weil sich mehrere Handler
 * (im Erweiterungs-Host mehrere Erweiterungen) eine Verbindung teilen. Ein Filter,
 * der nicht zur Nutzlast passt, ist `invalid-where` und gilt nicht.
 */
import * as v from 'valibot'
import { eventIdSchema, type EventId } from '../../brands'
import { CLIENT_KINDS, event, message, request } from '../define'
import type { Listen } from '../listen'
import {
  extEventNameSchema,
  extEventSchema,
  isExtEventName,
  type ExtEvent,
  type ExtEventName,
  type ExtPayload
} from './extension'
import { coreEventNames, type CoreEventName, type CoreEventOf, type PayloadOf } from './index'
import { sinceOutput } from './since'
import { matchesWhere, whereKey, whereSchema, type Where, type WhereData } from './where'

/** Ein Name, den eine Verbindung abonnieren kann: aus dem Katalog des Kerns oder `ext.<id>.*`. */
export type EventName = CoreEventName | ExtEventName

/** So viele Namen nimmt eine Anmeldung höchstens. */
const SUBSCRIBE_NAMES = 200

/**
 * Was an einem Namen nicht stimmt: Die Kern-Erweiterung, der das Ereignis gehört, läuft gerade nicht (das Abo gilt
 * trotzdem), oder der Filter passt nicht zur Nutzlast (das Abo gilt nicht).
 */
const SUBSCRIBE_REASONS = ['not-running', 'invalid-where'] as const
export type SubscribeReason = (typeof SUBSCRIBE_REASONS)[number]

/** Abo und Nachlesen der Ereignisse des Katalogs, für jede Art von Verbindung. */
export const events = {
  /**
   * Die Anfrage, mit der eine Verbindung Namen des Katalogs abonniert, mit `where` nur, was dazu passt. `refused`
   * nennt Namen mit Grund; die übrigen gelten.
   */
  subscribe: request('events.subscribe', {
    in: v.object({
      names: v.pipe(v.array(v.union([v.picklist(coreEventNames), extEventNameSchema])), v.maxLength(SUBSCRIBE_NAMES)),
      where: v.optional(whereSchema)
    }),
    out: v.object({
      refused: v.pipe(
        v.array(
          v.object({
            name: v.union([v.picklist(coreEventNames), extEventNameSchema]),
            reason: v.picklist(SUBSCRIBE_REASONS)
          })
        ),
        v.maxLength(SUBSCRIBE_NAMES)
      )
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
  extension: event('events.extension', extEventSchema, { clients: CLIENT_KINDS, role: 'stream' })
}

/** Die Antwort von `events.since`: Ereignisse nach dem Cursor, oder `expired`. */
type EventsSince = v.InferOutput<typeof sinceOutput>

/** Die Antwort von `events.subscribe`: was nicht abonniert ist, mit Grund. */
type Subscribed = v.InferOutput<typeof events.subscribe.output>

/** Wie ein Abo filtert: `where` aus Feldern der Nutzlast `P` (architecture/124). */
export interface OnOptions<P> {
  readonly where?: Where<P>
}

/** Was ein Client von den Ereignissen des Katalogs sieht. */
export interface EventsApi {
  /** Meldet `handler` für das Ereignis `name` an, mit `where` nur für Passendes; gibt das Abmelden zurück. */
  on<N extends CoreEventName>(
    name: N,
    handler: (event: CoreEventOf<N>) => void,
    options?: OnOptions<PayloadOf<N>>
  ): () => void
  /** Ein eigenes Ereignis einer Erweiterung, `ext.<id>.<was-geschah>` (erweiterungen/16). */
  on(name: ExtEventName, handler: (event: ExtEvent) => void, options?: OnOptions<ExtPayload>): () => void
  /** Wie `on`, aber nur für das erste passende Ereignis; danach ist der Handler abgemeldet. */
  once<N extends CoreEventName>(
    name: N,
    handler: (event: CoreEventOf<N>) => void,
    options?: OnOptions<PayloadOf<N>>
  ): () => void
  once(name: ExtEventName, handler: (event: ExtEvent) => void, options?: OnOptions<ExtPayload>): () => void
  /**
   * Was nach dem Ereignis `cursor` kam, in der Reihenfolge, höchstens
   * `JOURNAL_PAGE` (`more`: ab dem letzten weiterlesen). `expired`: den Stand neu lesen.
   */
  since(cursor: EventId): Promise<EventsSince>
}

/** Die Einträge des Bereichs `events`, wie `createApi` sie baut. */
interface EventsArea {
  subscribe(input: { names: EventName[]; where?: WhereData }): Promise<Subscribed>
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
  /** Was der Kern schon weiß, je Name und Filter (`whereKey`). */
  const asked = new Set<string>()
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
  /** Meldet `name` mit Filter dem Kern, einmal je Filter; ohne Filter fragt er ohne `where`. */
  function ask(name: EventName, where: WhereData | undefined): void {
    const filtered = where && Object.keys(where).length > 0 ? where : undefined
    const key = `${name}\n${whereKey(filtered)}`
    if (asked.has(key)) return
    asked.add(key)
    // Abgelehnt oder nicht angekommen: Die nächste Anmeldung fragt neu, statt still nichts zu bekommen.
    void area.subscribe(filtered ? { names: [name], where: filtered } : { names: [name] }).then(
      ({ refused }) => {
        if (refused.some((one) => one.name === name)) asked.delete(key)
      },
      () => asked.delete(key)
    )
  }
  function on(name: EventName, handler: (event: never) => void, options?: OnOptions<unknown>): () => void {
    // Eigene Ereignisse teilen sich einen Kanal; der Handler bekommt nur die mit seinem Namen.
    const channel = isExtEventName(name) ? events.extension.channel : name
    if (!heard.has(channel)) {
      heard.add(channel)
      // Vor dem ersten Handler angemeldet und nie abgemeldet: Der Kern schickt den Namen, bis die Verbindung endet.
      listen(channel, acknowledge)
    }
    const where = options?.where as WhereData | undefined
    ask(name, where)
    const deliver = handler as (event: unknown) => void
    return listen(channel, (value) => {
      const event = value as { name?: unknown; payload?: unknown }
      if (event.name === name && matchesWhere(event.payload, where)) deliver(value)
    })
  }
  return {
    since: (cursor) => area.since({ cursor }),
    on: on as EventsApi['on'],
    once: onceVia(on as EventsApi['on'])
  }
}

/** `once` aus einem `on`: Der Handler läuft beim ersten Ereignis, das `on` ihm gibt, danach ist er abgemeldet. */
export function onceVia(on: EventsApi['on']): EventsApi['once'] {
  function once(name: EventName, handler: (event: never) => void, options?: OnOptions<unknown>): () => void {
    let done = false
    // Das Abmelden steht erst nach `on` fest; ein Handler, der schon während `on` liefe, holt es danach nach.
    const stop: { off?: () => void } = {}
    const first = (event: never): void => {
      if (done) return
      done = true
      stop.off?.()
      handler(event)
    }
    stop.off = (on as (n: EventName, h: (event: never) => void, o?: OnOptions<unknown>) => () => void)(
      name,
      first,
      options
    )
    if (done) stop.off()
    return () => {
      done = true
      stop.off?.()
    }
  }
  return once as EventsApi['once']
}
