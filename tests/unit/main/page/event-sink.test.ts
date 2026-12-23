/**
 * Der Sink des Kerns (erweiterungen/14): Konformität und die Weitergabe an die
 * Abos der Verbindungen. Ein Abo endet mit dem Bereich seiner Verbindung.
 */
import { describe, expect, it, vi } from 'vitest'
import { createEventSink, createEvents, liveEvents } from '@src/main/page/event-sink'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { CoreEvent } from '@src/shared/contract/events'
import { eventIdOf } from '@src/shared/brands'
import { fakeConnection, fakePage } from '@tests/fakes/connection'
import { memoryJournal } from '@tests/fakes/event-journal'
import { sid } from '@tests/fakes/session-id'
import { eventSinkConformance } from '../../../event-sink/conformance'

// Die Konformität sendet auch `probe.done` einer Kern-Erweiterung (architecture/125).
vi.mock('@src/shared/plugins', async () => (await import('@tests/support/event-probe')).withEventProbe())

eventSinkConformance('createEventSink', (boot, now) => {
  const delivered: CoreEvent[] = []
  return {
    sink: createEventSink({ boot, now, outlets: [{ deliver: (event) => delivered.push(event) }] }),
    delivered: () => delivered
  }
})

function live() {
  const scopes = createConnectionScopes(vi.fn())
  const subscriptions = liveEvents(scopes.scopeOf)
  const sink = createEventSink({ boot: 'x', now: () => 7, outlets: [subscriptions] })
  return { scopes, subscriptions, sink }
}

describe('Abos der Verbindungen', () => {
  it('bekommt nur, wer den Namen abonniert hat, über den Kanal des Namens', () => {
    const { subscriptions, sink } = live()
    const window = fakePage(1)
    const host = fakeConnection('extension-host-1', 'extension-host')
    subscriptions.subscribe(window, ['session.ended'])
    subscriptions.subscribe(host, ['environment.opened'])

    sink.publish('session.ended', { sessionId: sid('s1'), kind: 'cli' })

    expect(window.send).toHaveBeenCalledWith('session.ended', {
      name: 'session.ended',
      id: 'x:1',
      at: 7,
      payload: { sessionId: 's1', kind: 'cli' }
    })
    expect(host.send).not.toHaveBeenCalled()
  })

  it('ein zweites Abo desselben Namens schickt nicht doppelt', () => {
    const { subscriptions, sink } = live()
    const window = fakePage(1)
    subscriptions.subscribe(window, ['session.ended'])
    subscriptions.subscribe(window, ['session.ended', 'session.status-changed'])

    sink.publish('session.ended', { sessionId: sid('s1'), kind: 'cli' })

    expect(window.send).toHaveBeenCalledTimes(1)
  })

  it('endet der Bereich der Verbindung, endet ihr Abo', () => {
    const { scopes, subscriptions, sink } = live()
    const window = fakePage(1)
    subscriptions.subscribe(window, ['session.ended'])

    scopes.endScopeOf(window, 'reload')
    sink.publish('session.ended', { sessionId: sid('s1'), kind: 'cli' })

    expect(window.send).not.toHaveBeenCalled()
    expect(subscriptions.count()).toBe(0)
  })

  it('eine geschlossene Verbindung abonniert nichts', () => {
    const { subscriptions, sink } = live()
    const window = fakePage(1)
    window.close()

    subscriptions.subscribe(window, ['session.ended'])
    sink.publish('session.ended', { sessionId: sid('s1'), kind: 'cli' })

    expect(window.send).not.toHaveBeenCalled()
    expect(subscriptions.count()).toBe(0)
  })
})

describe('createEvents', () => {
  it('schreibt jedes Ereignis ins Journal (erweiterungen/15), auch ohne Abo', () => {
    const journal = memoryJournal()
    const { events } = createEvents(createConnectionScopes(vi.fn()).scopeOf, vi.fn(), journal)

    events.publish('session.ended', { sessionId: sid('s1'), kind: 'cli' })
    events.publish('environment.opened', { environment: '/repo' as never })

    expect(journal.events.map((event) => [event.name, event.id.split(':')[1]])).toEqual([
      ['session.ended', '1'],
      ['environment.opened', '2']
    ])
  })
})

describe('Gegendruck: je Verbindung eine begrenzte Warteschlange (erweiterungen/15)', () => {
  function limited(limit: number) {
    const scopes = createConnectionScopes(vi.fn())
    const subscriptions = liveEvents(scopes.scopeOf, limit)
    const sink = createEventSink({ boot: 'q', now: () => 1, outlets: [subscriptions] })
    return { subscriptions, sink }
  }

  it('ohne Quittung trennt der Kern beim Überlauf mit slow-consumer und schickt nichts mehr', () => {
    const { subscriptions, sink } = limited(2)
    const host = fakeConnection('extension-host-1', 'extension-host')
    subscriptions.subscribe(host, ['session.ended'])

    for (const n of [1, 2, 3, 4]) sink.publish('session.ended', { sessionId: sid(`s${n}`), kind: 'cli' })

    expect(host.send.mock.calls.map(([, event]) => (event as CoreEvent).id)).toEqual(['q:1', 'q:2'])
    expect(host.disconnect).toHaveBeenCalledTimes(1)
    expect(host.disconnect).toHaveBeenCalledWith('slow-consumer')
    expect(subscriptions.count()).toBe(0)
  })

  it('beim Trennen erfährt der Kern den Cursor zum Nachlesen: die letzte Quittung, ohne eine das Ereignis vor dem Abo', () => {
    const { subscriptions, sink } = limited(1)
    const slow = vi.fn()
    subscriptions.onSlowConsumer(slow)
    sink.publish('environment.opened', { environment: '/repo' as never })
    const first = fakeConnection('extension-host-1', 'extension-host')
    subscriptions.subscribe(first, ['session.ended'])
    for (const n of [1, 2]) sink.publish('session.ended', { sessionId: sid(`s${n}`), kind: 'cli' })
    expect(slow).toHaveBeenCalledWith(first, eventIdOf('q', 1))

    const second = fakeConnection('extension-host-2', 'extension-host')
    subscriptions.subscribe(second, ['session.ended'])
    sink.publish('session.ended', { sessionId: sid('s3'), kind: 'cli' })
    subscriptions.ack(second, eventIdOf('q', 4))
    for (const n of [4, 5]) sink.publish('session.ended', { sessionId: sid(`s${n}`), kind: 'cli' })
    expect(slow).toHaveBeenLastCalledWith(second, eventIdOf('q', 4))
  })

  it('eine Quittung gibt die Plätze bis zu ihrem Ereignis frei', () => {
    const { subscriptions, sink } = limited(2)
    const host = fakeConnection('extension-host-1', 'extension-host')
    subscriptions.subscribe(host, ['session.ended'])

    sink.publish('session.ended', { sessionId: sid('s1'), kind: 'cli' })
    sink.publish('session.ended', { sessionId: sid('s2'), kind: 'cli' })
    subscriptions.ack(host, eventIdOf('q', 2))
    sink.publish('session.ended', { sessionId: sid('s3'), kind: 'cli' })
    sink.publish('session.ended', { sessionId: sid('s4'), kind: 'cli' })

    expect(host.send).toHaveBeenCalledTimes(4)
    expect(host.disconnect).not.toHaveBeenCalled()
  })

  it('Ereignisse, die eine Verbindung nicht abonniert hat, belegen keinen Platz', () => {
    const { subscriptions, sink } = limited(1)
    const host = fakeConnection('extension-host-1', 'extension-host')
    subscriptions.subscribe(host, ['session.ended'])

    sink.publish('environment.opened', { environment: '/repo' as never })
    sink.publish('environment.opened', { environment: '/repo' as never })
    sink.publish('session.ended', { sessionId: sid('s1'), kind: 'cli' })

    expect(host.send).toHaveBeenCalledTimes(1)
    expect(host.disconnect).not.toHaveBeenCalled()
  })

  it('ein Fenster lässt sich nicht trennen: Es bekommt weiter jedes Ereignis', () => {
    const { subscriptions, sink } = limited(1)
    const window = fakePage(1)
    subscriptions.subscribe(window, ['session.ended'])

    for (const n of [1, 2, 3]) sink.publish('session.ended', { sessionId: sid(`s${n}`), kind: 'cli' })

    expect(window.send).toHaveBeenCalledTimes(3)
    expect(subscriptions.count()).toBe(1)
  })
})

describe('Eigene Ereignisse ext.<id>.* über denselben Sink (erweiterungen/16, Q32)', () => {
  it('vergibt id und at in derselben Folge, schreibt ins Journal und schickt über events.extension', () => {
    const journal = memoryJournal()
    const scopes = createConnectionScopes(vi.fn())
    const { events, liveEvents: subscriptions, ownEvents } = createEvents(scopes.scopeOf, vi.fn(), journal)
    const host = fakeConnection('extension-host-1', 'extension-host')
    subscriptions.subscribe(host, ['ext.zaehler.gezaehlt'])

    events.publish('session.ended', { sessionId: sid('s1'), kind: 'cli' })
    const sent = ownEvents.publishOwn('ext.zaehler.gezaehlt', { art: 'offen' })

    expect(sent?.id.split(':')[1]).toBe('2')
    expect(journal.events.map((event) => event.name)).toEqual(['session.ended', 'ext.zaehler.gezaehlt'])
    expect(host.send).toHaveBeenCalledTimes(1)
    expect(host.send).toHaveBeenCalledWith('events.extension', {
      name: 'ext.zaehler.gezaehlt',
      id: sent?.id,
      at: expect.any(Number),
      payload: { art: 'offen' }
    })
  })

  it('ein eigenes Ereignis bekommt nur, wer genau diesen Namen abonniert hat', () => {
    const { subscriptions, sink } = live()
    const window = fakePage(1)
    subscriptions.subscribe(window, ['ext.zaehler.geleert'])

    sink.publishOwn('ext.zaehler.gezaehlt', {})

    expect(window.send).not.toHaveBeenCalled()
  })

  it('eine Hülle, die nicht passt (Name des Kerns, Nutzlast mit Zahl), geht nicht hinaus und verbraucht keine Nummer', () => {
    const delivered: CoreEvent[] = []
    const log = vi.fn()
    const sink = createEventSink({
      boot: 'x',
      now: () => 7,
      outlets: [{ deliver: (event) => delivered.push(event) }],
      log
    })

    expect(() => sink.publishOwn('session.ended' as never, {})).toThrow()
    expect(() => sink.publishOwn('ext.zaehler.gezaehlt', { anzahl: 3 } as never)).toThrow()
    sink.publishOwn('ext.zaehler.gezaehlt', {})

    expect(delivered.map((event) => event.id)).toEqual(['x:1'])
  })
})
