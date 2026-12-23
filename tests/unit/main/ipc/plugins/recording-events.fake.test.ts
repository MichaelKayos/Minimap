import { jsonSettings } from '@src/main/adapters/app-data/settings'
/**
 * Der Ersatz `recordingEvents` (architecture/125): Er besteht die Suite des Ports, nimmt Ereignisse des Kerns, der
 * Kern-Erweiterungen und eigene `ext.<id>.*`, prüft jede Nutzlast gegen den Katalog und lässt den Test scheitern,
 * wenn eine nicht passt, auch wenn die Stelle den Fehler fängt. `expectEvent` und `expectNoEvent` sind typisiert wie
 * `events.on`. Die Probe `probe.done` steht dafür in der Liste der Kern-Erweiterungen.
 */
import * as v from 'valibot'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { entryPath, type AbsolutePath } from '@src/shared/brands'
import { columnId } from '@src/shared/contract/events/ticket'
import type { CoreEventOf } from '@src/shared/contract/events'
import type { ExtEvent } from '@src/shared/contract/events/extension'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { defineMainPlugin, type PluginScope } from '@src/main/ipc/plugins/define'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createSettings } from '@src/main/settings'
import { fakeAppData } from '@tests/fakes/app-data'
import { expectEvent, expectNoEvent, recordingEvents } from '@tests/fakes/event-sink'
import { sid } from '@tests/fakes/session-id'
import { eventProbe } from '@tests/support/event-probe'
import { routeHarness } from '@tests/support/route-harness'
import { eventSinkConformance } from '@tests/event-sink/conformance'

vi.mock('@src/shared/plugins', async () => (await import('@tests/support/event-probe')).withEventProbe())

eventSinkConformance('recordingEvents', (boot, now) => {
  const sink = recordingEvents(boot, now)
  return { sink, delivered: () => sink.events }
})

const environment = '/env' as AbsolutePath

describe('recordingEvents: Nutzlast gegen den Katalog', () => {
  it('nimmt ein Ereignis des Kerns, einer Kern-Erweiterung und ein eigenes mit Hülle, in einer Folge', () => {
    const events = recordingEvents('t', () => 9)

    events.publish('files.changed', { environment, folder: entryPath('src') })
    expect(events.publishPlugin('probe.done', { environment, result: 'passed' })).toEqual({ id: 't:2' })
    expect(events.publishOwn('ext.zaehler.gezaehlt', { art: 'offen' })).toEqual({ id: 't:3' })

    expect(events.events).toEqual([
      { name: 'files.changed', id: 't:1', at: 9, payload: { environment, folder: 'src' } },
      { name: 'probe.done', id: 't:2', at: 9, payload: { environment, result: 'passed' } },
      { name: 'ext.zaehler.gezaehlt', id: 't:3', at: 9, payload: { art: 'offen' } }
    ])
    expect(events.names()).toEqual(['files.changed', 'probe.done', 'ext.zaehler.gezaehlt'])
  })

  it.each([
    [
      'des Kerns',
      (events: ReturnType<typeof recordingEvents>) => events.publish('files.changed', { environment } as never)
    ],
    [
      'einer Kern-Erweiterung',
      (events: ReturnType<typeof recordingEvents>) =>
        events.publishPlugin('probe.done', { environment, result: 'maybe' })
    ],
    [
      'eigenes',
      (events: ReturnType<typeof recordingEvents>) => events.publishOwn('ext.zaehler.gezaehlt', { anzahl: 3 } as never)
    ]
  ])('eine falsche Nutzlast eines Ereignisses %s wirft und wird nicht aufgezeichnet', (_case, send) => {
    const events = recordingEvents()

    expect(() => send(events)).toThrow()

    expect(events.events).toEqual([])
    expect(events.rejected).toHaveLength(1)
  })

  it('fängt die Stelle den Fehler, scheitert der Test trotzdem an expectEvent und expectNoEvent', () => {
    const events = recordingEvents()
    try {
      events.publish('session.status-changed', { sessionId: sid('s'), status: 'ended' } as never)
    } catch {
      // Wie eine Stelle, die ins Protokoll schreibt.
    }

    expect(() => expectNoEvent(events, 'session.ended')).toThrow(/session\.status-changed/)
    expect(() => expectEvent(events, 'session.status-changed')).toThrow(/session\.status-changed/)
  })

  it('publish nimmt kein Ereignis einer Kern-Erweiterung, publishPlugin keines des Kerns', () => {
    const events = recordingEvents()

    expect(() => events.publish('probe.done' as never, { environment, result: 'passed' } as never)).toThrow(
      'not-kernel:probe.done'
    )
    expect(events.publishPlugin('session.ended', { sessionId: 's' })).toBeUndefined()
    expect(events.publishPlugin('probe.other', {})).toBeUndefined()
    expect(events.events).toEqual([])
  })
})

describe('expectEvent und expectNoEvent', () => {
  function recorded() {
    const events = recordingEvents()
    events.publish('ticket.moved', {
      environment,
      ticket: entryPath('a.md'),
      from: v.parse(columnId, 'ready'),
      to: v.parse(columnId, 'build')
    })
    events.publishPlugin('probe.done', { environment, result: 'failed' })
    events.publishOwn('ext.zaehler.gezaehlt', { art: 'offen', ticket: 'a.md' })
    return events
  }

  it('findet ein Ereignis nach Name und einem Teil der Nutzlast und gibt die passenden zurück', () => {
    const events = recorded()

    expect(expectEvent(events, 'ticket.moved', { to: 'build' })).toEqual([events.events[0]])
    // Die Probe steht nur über vi.mock in der Liste, nicht in den Typen; eine echte Kern-Erweiterung braucht kein `as never`.
    expect(expectEvent(events, 'probe.done' as never, { result: 'failed' } as never)).toHaveLength(1)
    expect(expectEvent(events, 'ext.zaehler.gezaehlt', { art: 'offen' })).toHaveLength(1)
    expect(expectEvent(events, 'ticket.moved')).toHaveLength(1)
  })

  it('scheitert, wenn keines passt, und nennt, was kam', () => {
    const events = recorded()

    expect(() => expectEvent(events, 'ticket.moved', { to: 'verify' })).toThrow(/ticket\.moved/)
    expect(() => expectEvent(events, 'ticket.created')).toThrow()
  })

  it('expectNoEvent scheitert, sobald eines passt', () => {
    const events = recorded()

    expectNoEvent(events, 'ticket.changed')
    expectNoEvent(events, 'ticket.moved', { to: 'verify' })
    expectNoEvent(events, 'ext.zaehler.geleert')
    expect(() => expectNoEvent(events, 'ticket.moved', { from: 'ready' })).toThrow()
    expect(() => expectNoEvent(events, 'probe.done' as never)).toThrow()
  })

  it('Namen und Nutzlast sind typisiert wie events.on', () => {
    const events = recordingEvents()
    // Marken als Text, jedes Feld frei.
    expectTypeOf(expectEvent<'ticket.moved'>)
      .parameter(2)
      .toEqualTypeOf<
        | { readonly environment?: string; readonly ticket?: string; readonly from?: string; readonly to?: string }
        | undefined
      >()
    expectTypeOf(() => expectEvent(events, 'ticket.moved')).returns.toEqualTypeOf<CoreEventOf<'ticket.moved'>[]>()
    expectTypeOf(() => expectEvent(events, 'ext.zaehler.gezaehlt')).returns.toEqualTypeOf<ExtEvent[]>()
    // @ts-expect-error: kein Name des Katalogs
    expectNoEvent(events, 'ticket.gibt-es-nicht')
    // @ts-expect-error: Wort außerhalb der Auswahl
    expectNoEvent(events, 'extension.disabled', { reason: 'irgendwie' })
    // @ts-expect-error: kein Feld der Nutzlast
    expectNoEvent(events, 'ticket.moved', { spalte: 'build' })
  })
})

describe('Haupt-Teil einer Kern-Erweiterung mit dem Ersatz', () => {
  it('scope.publish kommt über publishPlugin im Ersatz an', () => {
    const events = recordingEvents()
    const log = { error: vi.fn(), info: vi.fn() }
    const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
    let scope: PluginScope<typeof eventProbe> | undefined
    const probeMain = defineMainPlugin(eventProbe, {
      provides: (own) => {
        scope = own
      },
      routes: () => ({}),
      contributes: { environmentOpened: () => ({ dispose: () => undefined }) }
    })
    const contributions = createPluginContributions(log)
    routeHarness<Page>((router) => {
      switchMainPlugins([probeMain], router, {}, log, { settings, events, contributions })
    })
    // Ein Kern-Teil startet beim ersten Gebrauch (erweiterungen/19): hier mit einem offenen Ordner (`environmentOpened`).
    contributions.environmentOpened(environment)

    expect(scope?.publish('probe.done', { environment, result: 'passed' })).toEqual({ id: 'test:1' })

    expectEvent(events, 'probe.done' as never, { result: 'passed' } as never)
  })
})
