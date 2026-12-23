/**
 * Ersatz für den Sink der Ereignisse (erweiterungen/14, architecture/125): zeichnet jedes Ereignis mit Hülle auf, wie
 * der echte Sink es weitergäbe, in einer Folge von `id`. Er nimmt, was der echte nimmt: Ereignisse des Kerns
 * (`publish`), der Kern-Erweiterungen (`publishPlugin`, so wie `PluginScope.publish` sie gibt) und eigene
 * `ext.<id>.*` der Nutzer-Erweiterungen (`publishOwn`). Startkennung `test` und eine Uhr, die bei 0 steht, wenn der
 * Test nichts vorgibt. Besteht die Suite `tests/event-sink/conformance.ts`.
 *
 * Jede Nutzlast wird gegen den Katalog geprüft. Passt sie nicht, wirft der Sink wie der echte in Vitest, und das
 * Ereignis steht unter `rejected`: Fängt die Stelle den Fehler (etwa um ihn zu protokollieren), scheitert der Test
 * trotzdem an `expectEvent` und `expectNoEvent`.
 */
import * as v from 'valibot'
import { expect } from 'vitest'
import { eventIdOf } from '@src/shared/brands'
import {
  coreEventEntry,
  eventOwner,
  type CoreEvent,
  type CoreEventName,
  type CoreEventOf,
  type PayloadOf
} from '@src/shared/contract/events'
import {
  extEventSchema,
  isExtEventName,
  type ExtEvent,
  type ExtEventName,
  type ExtPayload
} from '@src/shared/contract/events/extension'
import type { OwnEventSink } from '@src/main/page/event-sink'
import type { EventSink } from '@src/main/ports/event-sink'

/** Ein Ereignis, das der Sink nicht nahm, mit dem Befund. */
interface Rejected {
  readonly name: string
  readonly payload: unknown
  readonly problem: string
}

export interface RecordingEvents extends EventSink, OwnEventSink {
  /** Was bisher gemeldet wurde, mit Hülle. */
  readonly events: CoreEvent[]
  /** Was nicht zum Katalog passte und nicht aufgezeichnet wurde. */
  readonly rejected: Rejected[]
  /** Nur die Namen, in der Reihenfolge. */
  names(): Array<CoreEventName | ExtEventName>
}

/** Ob `name` einer Kern-Erweiterung gehört, nicht dem Kern selbst. */
const ofPlugin = (name: string): boolean => (eventOwner(name) ?? 'core') !== 'core'

export function recordingEvents(boot = 'test', now: () => number = () => 0): RecordingEvents {
  const events: CoreEvent[] = []
  const rejected: Rejected[] = []
  function refuse(name: string, payload: unknown, problem: string): never {
    rejected.push({ name, payload, problem })
    throw new Error(problem)
  }
  function record(schema: v.GenericSchema<unknown, CoreEvent>, name: string, payload: unknown) {
    const event = { name, id: eventIdOf(boot, events.length + 1), at: now(), payload }
    // Wie der echte Sink in Vitest: Was nicht zum Katalog passt, wirft.
    const parsed = v.safeParse(schema, event)
    if (!parsed.success) return refuse(name, payload, `${name}: ${v.summarize(parsed.issues)}`)
    events.push(parsed.output)
    return { id: parsed.output.id }
  }
  return {
    events,
    rejected,
    names: () => events.map((event) => event.name as CoreEventName | ExtEventName),
    publish(name, payload) {
      if (eventOwner(name) !== 'core') refuse(name, payload, `not-kernel:${name}`)
      record(coreEventEntry(name).value, name, payload)
    },
    publishPlugin: (name, payload) =>
      ofPlugin(name) ? record(coreEventEntry(name as CoreEventName).value, name, payload) : undefined,
    publishOwn: (name, payload) =>
      isExtEventName(name) ? record(extEventSchema, name, payload) : refuse(name, payload, `not-ext:${name}`)
  }
}

/** Was `expectEvent` und `expectNoEvent` vom Sink lesen. */
type Recorded = Pick<RecordingEvents, 'events' | 'rejected'>

/** Ein Wert mit Marke (`v.brand`) als sein Text: Im Test steht `'build'`, nicht `v.parse(columnId, 'build')`. */
type Unbranded<T> = T extends string ? (T extends v.Brand<infer _Name> ? string : T) : T

/** Ein Teil der Nutzlast `P` zum Vergleich: jedes Feld frei, Marken als Text, Picklisten bleiben Picklisten. */
export type PayloadPart<P> = { readonly [K in keyof P]?: Unbranded<P[K]> }

/** Die Ereignisse `name`, deren Nutzlast `payload` enthält; zuvor: Keines scheiterte am Katalog. */
function matching(sink: Recorded, name: string, payload: object | undefined): CoreEvent[] {
  const problems = sink.rejected.map(({ problem }) => problem).join('; ')
  expect(sink.rejected, `Ereignisse außerhalb des Katalogs: ${problems}`).toEqual([])
  const wanted = expect.objectContaining(payload ?? {}) as { asymmetricMatch(value: unknown): boolean }
  return sink.events.filter((event) => event.name === name && wanted.asymmetricMatch(event.payload))
}

/** Was der Sink aufzeichnete, kurz: für die Meldung, wenn nichts passt. */
const seen = (sink: Recorded) => sink.events.map(({ name, payload }) => ({ name, payload }))

/**
 * Prüft, dass der Sink das Ereignis `name` aufzeichnete, mit einer Nutzlast, die `payload` enthält (Teilvergleich,
 * wie `expect.objectContaining`). Zurück kommen alle passenden, typisiert wie in `events.on`.
 */
export function expectEvent<N extends CoreEventName>(
  sink: Recorded,
  name: N,
  payload?: PayloadPart<PayloadOf<N>>
): CoreEventOf<N>[]
export function expectEvent(sink: Recorded, name: ExtEventName, payload?: PayloadPart<ExtPayload>): ExtEvent[]
export function expectEvent(sink: Recorded, name: string, payload?: object): CoreEvent[] {
  const found = matching(sink, name, payload)
  if (found.length === 0) {
    expect(seen(sink), `kein ${name} mit dieser Nutzlast`).toContainEqual({
      name,
      payload: expect.objectContaining(payload ?? {})
    })
  }
  return found
}

/** Prüft, dass der Sink kein Ereignis `name` aufzeichnete, dessen Nutzlast `payload` enthält; ohne `payload` keines. */
export function expectNoEvent<N extends CoreEventName>(
  sink: Recorded,
  name: N,
  payload?: PayloadPart<PayloadOf<N>>
): void
export function expectNoEvent(sink: Recorded, name: ExtEventName, payload?: PayloadPart<ExtPayload>): void
export function expectNoEvent(sink: Recorded, name: string, payload?: object): void {
  expect(
    matching(sink, name, payload).map(({ name: found, payload: body }) => ({ name: found, payload: body })),
    `unerwartet ${name}`
  ).toEqual([])
}
