import { jsonSettings } from '@src/main/adapters/app-data/settings'
/**
 * Ereignisse lesen im Haupt-Teil einer Kern-Erweiterung (architecture/124, erweiterungen/16 Kriterium 1):
 * `scope.events` aus `provides` hat `on`, `once` und `since` wie jede Verbindung, mit `where`. Die Abos enden mit
 * dem Bereich der Erweiterung, abgeschaltet bekommt sie nichts mehr.
 */
import * as v from 'valibot'
import { describe, expect, expectTypeOf, it, vi } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import type { CoreEventOf } from '@src/shared/contract/events'
import type { EventsApi } from '@src/shared/contract/events/subscribe'
import { columnId } from '@src/shared/contract/events/ticket'
import { entry } from '@src/shared/contract/values'
import { defineMainPlugin, type PluginScope } from '@src/main/ipc/plugins/define'
import { createPluginContributions } from '@src/main/ipc/plugins/contributions'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createEventSink } from '@src/main/page/event-sink'
import { localEvents } from '@src/main/page/local-events'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { createSettings } from '@src/main/settings'
import { fakeAppData } from '@tests/fakes/app-data'
import { memoryJournal } from '@tests/fakes/event-journal'
import { eventProbe } from '@tests/support/event-probe'
import { routeHarness } from '@tests/support/route-harness'

vi.mock('@src/shared/plugins', async () => (await import('@tests/support/event-probe')).withEventProbe())

const log = { error: vi.fn(), info: vi.fn() }

function started() {
  const local = localEvents(log.error)
  const journal = memoryJournal()
  const sink = createEventSink({ boot: 'm', now: () => 3, outlets: [journal, local] })
  const settings = createSettings({ store: jsonSettings(fakeAppData()), broadcast: vi.fn(), log })
  const seen: CoreEventOf<'ticket.moved'>[] = []
  const first: CoreEventOf<'ticket.moved'>[] = []
  let scope: PluginScope<typeof eventProbe> | undefined
  const probeMain = defineMainPlugin(eventProbe, {
    provides: (own) => {
      scope = own
      own.events.on('ticket.moved', (event) => seen.push(event), { where: { to: 'verify' } })
      own.events.once('ticket.moved', (event) => first.push(event))
    },
    routes: () => ({}),
    contributes: { environmentOpened: () => ({ dispose: () => undefined }) }
  })
  const contributions = createPluginContributions(log)
  routeHarness<Page>((router) => {
    switchMainPlugins([probeMain], router, {}, log, {
      settings,
      events: sink,
      contributions,
      feed: { on: local.on, since: (cursor) => journal.since(cursor) }
    })
  })
  // Ein Kern-Teil startet beim ersten Gebrauch (erweiterungen/19): hier mit einem offenen Ordner (`environmentOpened`).
  contributions.environmentOpened(absolutePath('/repo'))
  const move = (ticket: string, to: string) =>
    sink.publish('ticket.moved', {
      environment: absolutePath('/repo'),
      ticket: v.parse(entry, ticket),
      from: v.parse(columnId, 'build'),
      to: v.parse(columnId, to)
    })
  return { seen, first, settings, move, scope: () => scope! }
}

describe('scope.events im Haupt-Teil einer Kern-Erweiterung', () => {
  it('abonniert ticket.moved über scope.events, mit where und once', () => {
    const { seen, first, move } = started()

    move('a.md', 'build')
    move('b.md', 'verify')

    expect(seen.map(({ payload }) => payload.ticket)).toEqual(['b.md'])
    expect(first.map(({ payload }) => payload.ticket)).toEqual(['a.md'])
  })

  it('abgeschaltet enden die Abos; eingeschaltet meldet provides sie neu an', () => {
    const { seen, settings, move } = started()

    settings.set('pluginSwitches', { probe: 'off' })
    move('a.md', 'verify')
    expect(seen).toEqual([])

    settings.set('pluginSwitches', {})
    move('b.md', 'verify')
    expect(seen.map(({ payload }) => payload.ticket)).toEqual(['b.md'])
  })

  it('nach dem Ende meldet on nichts mehr an', () => {
    const { settings, move, scope } = started()
    const old = scope()
    settings.set('pluginSwitches', { probe: 'off' })
    const late = vi.fn()

    old.events.on('ticket.moved', late)
    move('a.md', 'build')

    expect(late).not.toHaveBeenCalled()
  })

  it('since liest aus dem Journal nach', async () => {
    const { move, scope } = started()
    move('a.md', 'build')
    move('b.md', 'verify')

    const read = await scope().events.since('m:1' as never)

    expect('events' in read && read.events.map(({ id }) => id)).toEqual(['m:2'])
  })

  it('dieselbe Fläche wie jede Verbindung', () => {
    expectTypeOf<PluginScope['events']>().toEqualTypeOf<Pick<EventsApi, 'on' | 'once' | 'since'>>()
  })
})
