/**
 * Die Naht zwischen Oberfläche und Hauptprozess auf der Seite der Oberfläche:
 * `createApi` baut aus einem schmalen `Transport` das typisierte Objekt für
 * `window.minimap`. Der Transport kennt nur Kanäle und Werte, kein Electron.
 *
 * `createApi` meldet beim Aufbau jeden Ereigniskanal genau einmal beim Transport
 * an und verteilt selbst, synchron. Anfragen und Nachrichten warten, bis alle
 * Anmeldungen gelten (`ready`). „Erst abonnieren, dann anfragen“ hängt darum
 * nicht daran, dass der Transport synchron anmeldet.
 */
import type { HostInfo } from '../host'
import type { Language } from '../i18n'
import { byKey } from './by-key'
import { nameOf, type ApiOf, type Entry } from './define'
import { contract, contractEntries, type ContractApi, type MinimapApi } from './index'
import { leaveListener } from './leave'
import { eventsApi } from './events/subscribe'

/**
 * Was die Oberfläche vom Weg zum Hauptprozess braucht. Jeder Transport hält
 * diese Zusagen; die Konformitätssuite (`tests/unit/shared/contract/transport-conformance.ts`)
 * prüft sie für jeden.
 * Heute: Electron (`preload/electron-transport.ts`) und Rahmen über einen Strom
 * (`./frame-transport.ts`, architecture/114).
 *
 * - **Anmelden:** Eine Anmeldung mit `on` gilt, sobald `on` zurückkehrt, oder,
 *   gibt es ein `Promise` zurück, sobald dieses erfüllt ist. Ab dann kommt jedes
 *   Ereignis an, das der Hauptprozess sendet. `on` lehnt nicht ab.
 * - **Reihenfolge:** Anfragen und Nachrichten erreichen den Hauptprozess in der
 *   Reihenfolge der Aufrufe, `send` untereinander und gegenüber `invoke`. Ein
 *   Ereignis, das der Hauptprozess vor der Antwort auf eine Anfrage sendet, kommt
 *   vor der Antwort an. Ein Transport, der das nicht von sich aus kann, reiht ein.
 * - **Fehlerform:** Eine abgelehnte Anfrage lehnt mit einem `Error` ab, dessen
 *   `message` der markierte Fehler aus `ipcError` (`../failure`) ist, ohne
 *   Vorsatz des Transports; `remoteFailure` liest ihn. Scheitert der Transport
 *   selbst, etwa ohne Handler für den Kanal, ist es ein solcher Fehler der Art
 *   `unexpected`.
 */
export interface Transport {
  /** Eine Anfrage mit genau einer Eingabe; ohne Eingabe `undefined`. */
  invoke(channel: string, input: unknown): Promise<unknown>
  /** Eine Nachricht mit genau einer Eingabe, ohne auf etwas zu warten. */
  send(channel: string, input: unknown): void
  /**
   * Ein Empfänger für einen Ereigniskanal. `createApi` meldet je Kanal genau
   * einen an, vor der ersten Anfrage; der Empfänger wirft nicht.
   */
  on(channel: string, listener: (value: unknown) => void): void | Promise<void>
  /** Was beim Laden des Fensters schon feststeht. */
  readonly boot: { readonly host: HostInfo; readonly language: Language }
}

/** Meldet einen Abonnenten für einen Ereigniskanal an und gibt das Abmelden zurück. */
export type Listen = (channel: string, listener: (value: unknown) => void) => () => void

/** Der Weg, den die API nimmt: Anfragen und Nachrichten erst, wenn alle Anmeldungen gelten. */
interface Connection extends Pick<Transport, 'invoke' | 'send'> {
  readonly listen: Listen
  /** Erfüllt, sobald jeder Ereigniskanal angemeldet ist. Lehnt nicht ab. */
  ready(): Promise<void>
  /**
   * Wohin der Fehler eines Abonnenten geht, und der einer gescheiterten
   * Anmeldung. Bis die Oberfläche etwas setzt, in die Konsole.
   */
  onListenerError(handler: (error: unknown) => void): void
}

type Subscriber = (value: unknown) => void

/**
 * Meldet jeden der Kanäle gleich beim Transport an und verteilt ihre Ereignisse
 * an die Abonnenten. Bis alle Anmeldungen gelten, stehen Anfragen und
 * Nachrichten in einer Schlange, in der Reihenfolge der Aufrufe.
 */
export function connect(transport: Transport, channels: Iterable<string>): Connection {
  let listenerError = (error: unknown): void => console.error('Abonnent eines Ereignisses:', error)
  const report = (error: unknown): void => {
    try {
      listenerError(error)
    } catch (reporting) {
      console.error('Fehler eines Abonnenten melden:', reporting, error)
    }
  }

  function dispatch(subscribers: Set<Subscriber>, value: unknown): void {
    // Über eine Kopie: Wer sich während der Verteilung an- oder abmeldet,
    // ändert die laufende Runde nicht, außer dass Abgemeldete nichts mehr bekommen.
    for (const subscriber of [...subscribers]) {
      if (!subscribers.has(subscriber)) continue
      try {
        subscriber(value)
      } catch (error) {
        // Ein Abonnent, der wirft, hält die anderen nicht auf.
        report(error)
      }
    }
  }

  const hub = new Map<string, Set<Subscriber>>()
  const registrations: Array<Promise<void>> = []
  for (const channel of channels) {
    if (hub.has(channel)) continue
    const subscribers = new Set<Subscriber>()
    hub.set(channel, subscribers)
    const registered = transport.on(channel, (value) => dispatch(subscribers, value))
    if (registered) registrations.push(registered)
  }

  // Ohne asynchrone Anmeldung gibt es keine Schlange: Alles geht sofort hinaus.
  let queue: Array<() => void> | undefined = registrations.length > 0 ? [] : undefined
  const flush = (): void => {
    const waiting = queue ?? []
    // In einem Zug: Kein Aufruf von außen kommt zwischen die wartenden.
    queue = undefined
    for (const call of waiting) call()
  }
  const ready = Promise.all(registrations).then(flush, (error: unknown) => {
    flush()
    report(error)
  })
  const whenReady = (call: () => void): void => {
    if (queue) queue.push(call)
    else call()
  }

  return {
    invoke: (channel, input) =>
      queue
        ? new Promise((resolve, reject) =>
            whenReady(() => {
              transport.invoke(channel, input).then(resolve, reject)
            })
          )
        : transport.invoke(channel, input),
    send: (channel, input) => whenReady(() => transport.send(channel, input)),
    listen: (channel, listener) => {
      const subscribers = hub.get(channel)
      if (!subscribers) throw new Error(`Kein angemeldeter Ereigniskanal: ${channel}`)
      // Je Anmeldung ein eigener Eintrag: Wer zweimal abonniert, bekommt es zweimal.
      const subscriber: Subscriber = (value) => listener(value)
      subscribers.add(subscriber)
      return () => {
        subscribers.delete(subscriber)
      }
    },
    ready: () => ready,
    onListenerError: (handler) => {
      listenerError = handler
    }
  }
}

/** Ein Bereich des Vertrags als Objekt für `window.minimap`. */
export function apiOf<C extends Record<string, Entry>>(
  contract: C,
  calls: Pick<Transport, 'invoke' | 'send'>,
  listen: Listen
): ApiOf<C> {
  const api: Record<string, unknown> = {}
  for (const [name, entry] of Object.entries(contract)) {
    api[nameOf(name, entry)] = callOf(entry, calls, listen)
  }
  return api as ApiOf<C>
}

/** Die Funktion zu einem Eintrag: Anfrage, Nachricht, Anmeldung an ein Ereignis, auch je Schlüssel. */
function callOf(entry: Entry, calls: Pick<Transport, 'invoke' | 'send'>, listen: Listen): unknown {
  const { channel } = entry
  switch (entry.kind) {
    case 'request':
      return (input?: unknown) => calls.invoke(channel, input)
    case 'message':
      return (input?: unknown) => calls.send(channel, input)
    case 'event': {
      const all = (listener: (value: unknown) => void): (() => void) => listen(channel, listener)
      if (entry.key === undefined) return all
      const perKey = byKey(listen, channel, entry.key)
      return (key: string | ((value: unknown) => void), listener: (value: unknown) => void) =>
        typeof key === 'function' ? all(key) : perKey(key, listener)
    }
  }
}

/** Alles von `window.minimap` außer dem, was nur das Preload-Skript kann. */
type ClientApi = Omit<MinimapApi, 'pathOfFile'>

export function createApi(transport: Transport): ClientApi {
  const connection = connect(
    transport,
    contractEntries.filter((entry) => entry.kind === 'event').map((entry) => entry.channel)
  )
  const { listen } = connection
  const built: Record<string, unknown> = {}
  for (const [name, area] of Object.entries(contract)) built[name] = apiOf(area, connection, listen)
  const areas = built as ContractApi
  const eventsArea = built['events'] as ApiOf<typeof contract.events>
  return {
    ...areas,
    // Die Ereignisse des Katalogs nach Namen, nicht als `on…` je Eintrag (erweiterungen/14).
    events: eventsApi(listen, eventsArea),
    app: {
      ...areas.app,
      // Wer das Fenster schließen will, wartet auf die Antwort. Ist die Oberfläche
      // noch nicht so weit, hat sie nichts zu verlieren: Der Client antwortet selbst
      // mit Ja, und es gilt nur die letzte Anmeldung.
      onLeaveRequested: leaveListener(listen, contract.app.leaveRequested.channel, (requestId) =>
        areas.app.answerLeave({ requestId, allowed: true })
      )
    },
    // Synchron lesbar: Das Terminal braucht beides schon beim Anlegen.
    host: transport.boot.host,
    language: transport.boot.language,
    // Als Funktion: `contextBridge` gibt nur Funktionen und Werte weiter.
    onListenerError: connection.onListenerError
  }
}
