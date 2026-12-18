/**
 * Ersatz für den Port `EventSink` (erweiterungen/14): zeichnet jedes Ereignis
 * mit Hülle auf, wie der echte Sink es weitergäbe. Startkennung `test` und eine
 * Uhr, die bei 0 steht, wenn der Test nichts vorgibt. Besteht die Suite
 * `tests/event-sink/conformance.ts`.
 */
import * as v from 'valibot'
import { coreEventEntry, type CoreEvent, type CoreEventName } from '@src/shared/contract/events'
import type { EventSink } from '@src/main/ports/event-sink'

export interface RecordingEvents extends EventSink {
  /** Was bisher gemeldet wurde, mit Hülle. */
  readonly events: CoreEvent[]
  /** Nur die Namen, in der Reihenfolge. */
  names(): CoreEventName[]
}

export function recordingEvents(boot = 'test', now: () => number = () => 0): RecordingEvents {
  const events: CoreEvent[] = []
  return {
    events,
    names: () => events.map((event) => event.name as CoreEventName),
    publish(name, payload) {
      const event = { name, id: `${boot}:${events.length + 1}`, at: now(), payload }
      // Wie der echte Sink in Vitest: Was nicht zum Katalog passt, wirft.
      events.push(v.parse(coreEventEntry(name).value, event))
    }
  }
}
