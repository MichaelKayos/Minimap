/**
 * Konformitätssuite für den Port `EventSink` (erweiterungen/14, ADR 0027): was
 * jeder Sink zusagt, der echte (`createEventSink` in `src/main/page/event-sink.ts`)
 * wie der Ersatz `recordingEvents` aus `tests/fakes/event-sink.ts`. Eine Umsetzung
 * bringt eine Fabrik mit: einen Sink mit Startkennung `boot` und der Uhr `now`,
 * und was er bisher weitergab.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { eventIdSchema } from '../../src/shared/brands'
import { coreEventEntry, type CoreEvent } from '../../src/shared/contract/events'
import type { EventSink } from '../../src/main/ports/event-sink'
import { sid } from '../fakes/session-id'

export interface OpenSink {
  sink: EventSink
  /** Was der Sink bisher weitergab, in der Reihenfolge. */
  delivered(): readonly CoreEvent[]
}

export function eventSinkConformance(name: string, open: (boot: string, now: () => number) => OpenSink): void {
  describe(`EventSink: ${name}`, () => {
    it('vergibt id als <startkennung>:<nummer>, fortlaufend ab 1, und at von der Uhr', () => {
      let clock = 1_000
      const { sink, delivered } = open('a1b2', () => clock)

      sink.publish('session.ended', { sessionId: sid('s1') })
      clock = 2_000
      sink.publish('session.status-changed', { sessionId: sid('s2'), status: 'needs-you' })

      expect(delivered()).toEqual([
        { name: 'session.ended', id: 'a1b2:1', at: 1_000, payload: { sessionId: 's1' } },
        { name: 'session.status-changed', id: 'a1b2:2', at: 2_000, payload: { sessionId: 's2', status: 'needs-you' } }
      ])
      for (const event of delivered()) expect(v.is(eventIdSchema, event.id)).toBe(true)
    })

    it('jede Hülle passt zum Schema ihres Eintrags im Vertrag', () => {
      const { sink, delivered } = open('b', () => 5)

      sink.publish('environment.opened', { environment: '/repo' as never })
      sink.publish('terminal.ended', { terminalId: 't-1' as never, kind: 'shell', end: 'exited' })

      for (const event of delivered()) {
        const entry = coreEventEntry(event.name as 'environment.opened')
        expect(v.is(entry.value, event), event.name).toBe(true)
      }
    })

    it('gibt eine Nutzlast außerhalb des Katalogs nicht weiter (in Vitest wirft sie)', () => {
      const { sink, delivered } = open('c', () => 5)

      expect(() => sink.publish('session.status-changed', { sessionId: sid('s'), status: 'ended' } as never)).toThrow()

      expect(delivered()).toEqual([])
    })
  })
}
