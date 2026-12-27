/**
 * Der Sink der Ereignisse des Katalogs (erweiterungen/14, ADR 0027) und sein
 * erster Ausgang, die Abos der Verbindungen. Der Zusammenbau baut beides
 * einmal (`app/compose.ts`); die Stellen im Kern bekommen nur den Port
 * `EventSink` (`ports/event-sink.ts`). Eigene Ereignisse der Erweiterungen
 * (erweiterungen/16) nimmt derselbe Sink über `publishOwn`, nur von den Routen
 * `extension-events.*`, nachdem sie Absender und Manifest geprüft haben.
 * Ereignisse der Kern-Erweiterungen (architecture/123) nimmt er über
 * `publishPlugin`, nur aus dem Bereich ihres Haupt-Teils (`ipc/plugins/plugin-events.ts`);
 * `publish` nimmt nur die des Kerns selbst.
 */
import { eventIdOf, type ConnectionId, type EventId } from '../../shared/brands'
import { outgoingProblem } from '../../shared/contract/define'
import { coreEventEntry, eventOwner, type CoreEvent, type CoreEventName } from '../../shared/contract/events'
import { isExtEventName, type ExtEventName, type ExtPayload } from '../../shared/contract/events/extension'
import { events as eventsArea, type EventName } from '../../shared/contract/events/subscribe'
import { matchesWhere, whereKey, type WhereData } from '../../shared/contract/events/where'
import type { EventEntry } from '../../shared/contract/define'
import type { Connection } from '../ports/connection'
import type { EventOutlet, EventSink } from '../ports/event-sink'
import type { ScopeOf } from './connection-scope'
import { localEvents, type LocalEvents } from './local-events'
import { checkOutgoing } from './outgoing'
import { publish } from './publish'

interface EventSinkParts {
  /** Die Startkennung: neu je Start der App, Kleinbuchstaben und Ziffern. */
  boot: string
  now(): number
  outlets: readonly EventOutlet[]
  /** Wohin ein Ausgang meldet, der wirft. Ohne Angabe in die Konsole. */
  log?(operation: string, error: unknown): void
}

/** Der Sink für eigene Ereignisse der Erweiterungen (erweiterungen/16): dieselbe Folge von `id`, dieselben Ausgänge. */
export interface OwnEventSink {
  /** Gibt ein geprüftes Ereignis `ext.<id>.*` weiter; zurück kommt seine `id`, oder nichts, wenn die Hülle nicht passt. */
  publishOwn(
    name: ExtEventName,
    payload: ExtPayload,
    origin?: CoreEvent['origin']
  ): { readonly id: EventId } | undefined
  /**
   * Gibt ein Ereignis einer Kern-Erweiterung weiter (architecture/123); zurück kommt seine `id`, oder nichts, wenn
   * der Name keiner Kern-Erweiterung gehört oder die Nutzlast nicht passt. Wer sendet, prüft `publishPluginEvent`.
   */
  publishPlugin(name: string, payload: unknown): { readonly id: EventId } | undefined
}

/** Ob `name` ein Ereignis einer Kern-Erweiterung ist, nicht eines des Kerns selbst. */
const ofPlugin = (name: string): boolean => (eventOwner(name) ?? 'core') !== 'core'

/** Der Eintrag, nach dem ein Ereignis geprüft und verschickt wird: sein eigener im Katalog, oder `events.extension`. */
function entryOf(name: string): EventEntry<unknown> {
  return isExtEventName(name) ? eventsArea.extension : coreEventEntry(name as CoreEventName)
}

/** Eine Startkennung für `createEventSink`: die Zeit des Starts in Basis 36. */
function bootId(startedAt: number): string {
  return Math.floor(startedAt).toString(36)
}

/**
 * Nimmt jedes Ereignis an, vergibt `id` und `at`, prüft die Hülle gegen den
 * Vertrag (immer; in Vitest wirft eine Abweichung, `checkOutgoing`) und gibt sie jedem
 * Ausgang. Was nicht passt, geht nicht hinaus und verbraucht keine Nummer.
 */
export function createEventSink({ boot, now, outlets, log }: EventSinkParts): EventSink & OwnEventSink {
  let last = 0
  const report = log ?? ((operation, error) => console.error(operation, error))
  function emit(
    entry: EventEntry<unknown>,
    name: string,
    payload: unknown,
    origin?: CoreEvent['origin']
  ): { id: EventId } | undefined {
    const event: CoreEvent = { name, id: eventIdOf(boot, last + 1), at: now(), payload, ...(origin && { origin }) }
    // Immer geprüft, auch im ausgelieferten Build: Ereignisse sind selten, und ins Journal darf kein Inhalt.
    const problem = outgoingProblem(entry, event)
    if (problem !== undefined) {
      // In Vitest wirft das; sonst steht die Abweichung im Protokoll.
      checkOutgoing(entry, event, () => {})
      report('Ereignis melden', new Error(problem))
      return undefined
    }
    last += 1
    for (const outlet of outlets) {
      try {
        outlet.deliver(event)
      } catch (error) {
        report(`Ereignis ${name} weitergeben`, error)
      }
    }
    return { id: event.id }
  }
  return {
    publish(name, payload) {
      // Nur die des Kerns: Ein Ereignis einer Kern-Erweiterung kommt allein aus ihrem Haupt-Teil.
      if (eventOwner(name) !== 'core') return report('Ereignis melden', new Error(`not-kernel:${name}`))
      emit(coreEventEntry(name), name, payload)
    },
    // Immer gegen die Hülle eigener Ereignisse: Ein Name des Kerns passt nicht und geht nicht hinaus.
    publishOwn: (name, payload, origin) => emit(eventsArea.extension, name, payload, origin),
    publishPlugin: (name, payload) =>
      ofPlugin(name) ? emit(coreEventEntry(name as CoreEventName), name, payload) : undefined
  }
}

/** Die Abos der Verbindungen: welche Verbindung welche Namen bekommt. */
export interface LiveEvents extends EventOutlet {
  /**
   * Ab jetzt bekommt `connection` diese Namen, bis ihr Bereich endet; auch eigene `ext.<id>.*` (erweiterungen/16).
   * Mit `where` nur, was dazu passt (architecture/124); mehrere Abos eines Namens gelten zusammen, eines ohne Filter
   * nimmt alles.
   */
  subscribe(
    connection: Connection,
    names: readonly EventName[],
    where?: WhereData,
    visible?: (event: CoreEvent) => boolean
  ): void
  /** `connection` hat alles bis zum Ereignis `id` verarbeitet: Ihre Plätze bis dahin werden frei. */
  ack(connection: Pick<Connection, 'id'>, id: EventId): void
  /** Wie viele Verbindungen gerade etwas abonniert haben. */
  count(): number
  /**
   * Meldet jede Trennung wegen `slow-consumer` mit dem Cursor zum Nachlesen (ADR 0027): die letzte Quittung der
   * Verbindung, ohne eine das letzte Ereignis vor ihrem Abo; ohne Ereignis seit dem Start keiner.
   */
  onSlowConsumer(listener: (connection: Connection, cursor: EventId | undefined) => void): () => void
}

/**
 * So viele Ereignisse darf eine Verbindung unquittiert haben (erweiterungen/15).
 * Ereignisse sind selten (Q34); ein Schub entsteht nur, wenn sich viele Ordner
 * auf einmal ändern. Ein Client, der nachkommt, quittiert in derselben Runde.
 */
const EVENT_QUEUE_LIMIT = 1_000

/**
 * So viele verschiedene Filter hält der Kern je Verbindung und Name. Abmelden erreicht ihn nicht (Ereignisse sind
 * selten, Q34), Filter sammeln sich also; darüber gilt das Abo ohne Filter, die Verbindung filtert dann selbst.
 */
const WHERE_PER_NAME = 50

/** Je Name: alles (`'all'`) oder die Filter, von denen einer passen muss, nach Schlüssel. */
type Wanted = 'all' | Map<string, WhereData>

interface Subscriber {
  readonly visible: (event: CoreEvent) => boolean
  readonly connection: Connection
  readonly names: Map<string, Wanted>
  /** Was die Verbindung bekam und noch nicht quittiert hat, in der Reihenfolge. */
  readonly unacked: EventId[]
  /** Bis hierher hat sie alles: ihre letzte Quittung, vorher das letzte Ereignis vor dem Abo. */
  acked: EventId | undefined
}

/** Was eine Verbindung von einem Namen will, nach einem weiteren Abo mit `where` (ohne: alles). */
function widened(known: Wanted | undefined, where: WhereData | undefined): Wanted {
  if (known === 'all' || !where || Object.keys(where).length === 0) return 'all'
  const filters = known ?? new Map<string, WhereData>()
  filters.set(whereKey(where), where)
  return filters.size > WHERE_PER_NAME ? 'all' : filters
}

/** Ob eine Verbindung, die so viel von einem Namen will, `event` bekommt. */
function wants(wanted: Wanted | undefined, event: CoreEvent): boolean {
  if (wanted === undefined || wanted === 'all') return wanted === 'all'
  return [...wanted.values()].some((where) => matchesWhere(event.payload, where))
}

/**
 * Der Ausgang zu den Verbindungen: Jedes Ereignis geht an jede Verbindung, die
 * seinen Namen abonniert hat und deren Art es nennt (`clients`), als `evt` mit
 * dem Namen als Kanal, in der Reihenfolge des Sinks. Das Abo gehört dem Bereich
 * der Verbindung (`scopeOf`) und endet mit ihm.
 *
 * Gegendruck (erweiterungen/15, ADR 0027): Je Verbindung stehen höchstens
 * `limit` Ereignisse unquittiert aus (`ack`, Nachricht `events.ack`). Passt das
 * nächste nicht mehr hinein, trennt der Kern sie mit `slow-consumer` und schickt
 * es nicht; der Client liest über den Cursor nach. Lieber trennen als auslassen:
 * Kein Ereignis fällt still weg. Ein Fenster lässt sich nicht trennen
 * (`disconnect` fehlt); es bekommt weiter alles.
 */
export function liveEvents(scopeOf: ScopeOf, limit = EVENT_QUEUE_LIMIT): LiveEvents {
  const subscribers = new Map<ConnectionId, Subscriber>()
  const slowListeners = new Set<(connection: Connection, cursor: EventId | undefined) => void>()
  /** Das letzte Ereignis, das der Ausgang sah. */
  let last: EventId | undefined

  /** Schickt `event` an `subscriber`, oder trennt die Verbindung, wenn ihre Warteschlange voll ist. */
  function offer(subscriber: Subscriber, entry: EventEntry<unknown>, event: CoreEvent): void {
    const { connection, unacked } = subscriber
    if (!connection.disconnect) return publish(connection, entry, event)
    if (unacked.length >= limit) {
      subscribers.delete(connection.id)
      for (const listener of slowListeners) listener(connection, subscriber.acked)
      return connection.disconnect('slow-consumer')
    }
    unacked.push(event.id)
    publish(connection, entry, event)
  }

  return {
    subscribe(connection, names, where, visible = () => true) {
      const scope = scopeOf(connection)
      if (!scope.alive) return
      let known = subscribers.get(connection.id)
      if (!known) {
        const created: Subscriber = { connection, visible, names: new Map<string, Wanted>(), unacked: [], acked: last }
        known = created
        subscribers.set(connection.id, created)
        scope.own({
          dispose: () => {
            if (subscribers.get(connection.id) === created) subscribers.delete(connection.id)
          }
        })
      }
      for (const name of names) known.names.set(name, widened(known.names.get(name), where))
    },
    ack(connection, id) {
      const subscriber = subscribers.get(connection.id)
      const index = subscriber?.unacked.indexOf(id) ?? -1
      if (!subscriber || index < 0) return
      subscriber.unacked.splice(0, index + 1)
      subscriber.acked = id
    },
    count: () => subscribers.size,
    onSlowConsumer(listener) {
      slowListeners.add(listener)
      return () => void slowListeners.delete(listener)
    },
    deliver(event) {
      const { name } = event
      last = event.id
      const entry = entryOf(name)
      for (const subscriber of [...subscribers.values()]) {
        if (
          wants(subscriber.names.get(name), event) &&
          entry.clients.includes(subscriber.connection.kind) &&
          subscriber.visible(event)
        ) {
          offer(subscriber, entry, event)
        }
      }
    }
  }
}

/**
 * Sink und Abos eines Starts, wie der Zusammenbau sie baut: Startkennung aus der
 * Zeit des Starts, die Uhr des Systems, erster Ausgang das Journal
 * (erweiterungen/15), dann die Abos der Verbindungen. So steht ein Ereignis im
 * Journal, bevor eine Verbindung es sieht: Wer danach mit seiner `id` nachliest, findet es. Zuletzt
 * die Abonnenten im Hauptprozess (`localEvents`, architecture/124), nach den Verbindungen.
 */
export function createEvents(
  scopeOf: ScopeOf,
  log: (operation: string, error: unknown) => void,
  journal: EventOutlet
): { events: EventSink; ownEvents: OwnEventSink; liveEvents: LiveEvents; localEvents: LocalEvents } {
  const live = liveEvents(scopeOf)
  const local = localEvents(log)
  const sink = createEventSink({ boot: bootId(Date.now()), now: Date.now, outlets: [journal, live, local], log })
  return { events: sink, ownEvents: sink, liveEvents: live, localEvents: local }
}
