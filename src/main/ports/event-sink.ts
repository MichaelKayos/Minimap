/**
 * Port „Ereignis-Sink“ (erweiterungen/14, ADR 0027): Jedes Ereignis des
 * Katalogs (`shared/contract/events/`) entsteht an genau einer Stelle im Kern,
 * dort, wo der Zustand wechselt, und geht über diesen Port. Der Sink vergibt
 * `id` (`<startkennung>:<nummer>`) und `at` und gibt die Hülle an seine
 * Ausgänge: die Abos der Verbindungen (`liveEvents` in `page/event-sink.ts`),
 * mit erweiterungen/15 dazu das Journal. Keine Route veröffentlicht ein
 * Ereignis des Katalogs am Sink vorbei (`tests/lint/ereignisse-des-kerns.test.ts`).
 *
 * Ereignisse sind nur zum Lesen: `publish` gibt nichts zurück, ein Ausgang kann
 * nichts verhindern oder ändern.
 */
import type { CoreEvent, KernelEventName, PayloadOf } from '../../shared/contract/events'

export interface EventSink {
  /**
   * Meldet, was eben geschah. Eine Nutzlast, die nicht zum Katalog passt, geht nicht hinaus. Nur Ereignisse des
   * Kerns: Die einer Kern-Erweiterung meldet ihr Haupt-Teil über seinen Bereich (`PluginScope.publish`, architecture/123).
   */
  publish<N extends KernelEventName>(name: N, payload: PayloadOf<N>): void
}

/**
 * Ein Ausgang des Sinks: bekommt jedes Ereignis mit Hülle, in der Reihenfolge
 * der Vergabe. Wirft er, bekommen die übrigen es trotzdem.
 */
export interface EventOutlet {
  deliver(event: CoreEvent): void
}
