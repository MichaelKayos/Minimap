/**
 * Kriterium 4 von erweiterungen/19 (Kriterium 1 von 16 für den Kern): Ein Kern-Haupt-Teil hört mit
 * `api.events.on` und liest mit `since`, über dieselben Routen `events.*`, denselben Ausgang und dasselbe Journal wie
 * eine Nutzer-Erweiterung im Host (`extension-events-round-trip.test.ts`). Dazwischen die echte Verbindung im Prozess
 * (`coreConnectionIpc` über `channelMain`) und der echte Schalter: Die API entsteht beim ersten Gebrauch, Abschalten
 * beendet ihr Abo.
 */
import { jsonSettings } from '@src/main/adapters/app-data/settings'
import * as v from 'valibot'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createActivityLedger } from '@src/shared/registration'
import { absolutePath, eventIdOf } from '@src/shared/brands'
import type { CoreEvent } from '@src/shared/contract/events'
import { request } from '@src/shared/contract/define'
import { definePlugin } from '@src/shared/plugins/define'
import { coreConnectionIpc } from '@src/main/adapters/electron/core-connection'
import { coreApiClient } from '@src/main/ipc/plugins/core-context'
import { defineMainPlugin } from '@src/main/ipc/plugins/define'
import { switchMainPlugins } from '@src/main/ipc/plugins/switch'
import { createRouter } from '@src/main/ipc/router'
import { routeEvents } from '@src/main/ipc/routes/events'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createEventSink, liveEvents } from '@src/main/page/event-sink'
import type { RouterIpc } from '@src/main/ports/app-shell'
import type { Connection } from '@src/main/ports/connection'
import { createSettings } from '@src/main/settings'
import { fakeAppData } from '@tests/fakes/app-data'
import { fakePage } from '@tests/fakes/connection'
import { memoryJournal } from '@tests/fakes/event-journal'
import { channelMain, type NodePortMain } from '@tests/connection-ipc/node-port'

const ports: NodePortMain[] = []
afterEach(() => {
  for (const port of ports.splice(0)) port.close()
})

/** Fenster ohne Electron: Die Anfrage der Probe kommt über `handle`, wie über IPC. */
function windows() {
  const handlers = new Map<string, (event: { sender: Connection }, input: unknown) => unknown>()
  const ipc: RouterIpc<{ sender: Connection }> = {
    handle: (channel, handler) => void handlers.set(channel, handler as never),
    removeHandler: (channel) => void handlers.delete(channel),
    on: () => {},
    removeListener: () => {}
  }
  const call = (channel: string, input: unknown) => handlers.get(channel)?.({ sender: fakePage(1) }, input)
  return { ipc, call }
}

const BUILD = 'build-1'
const ping = request('kernprobe.ping', { in: v.string(), out: v.string() })
const probe = definePlugin({
  id: 'kernprobe',
  contract: { kernprobe: { ping } },
  messages: { de: {}, en: {} },
  settings: {},
  menuCommands: {},
  pages: {}
})
const moved = {
  environment: '/repo' as never,
  ticket: '.scratch/a/issues/01.md' as never,
  from: 'todo' as never,
  to: 'review' as never
}

/** Kern mit Router, Sink, Journal und Abos; die Kern-Probe hört in `provides` auf `ticket.moved`. */
function core(seen: CoreEvent[]) {
  const scopes = createConnectionScopes(vi.fn())
  const live = liveEvents(scopes.scopeOf)
  const journal = memoryJournal()
  const sink = createEventSink({ boot: 'b1', now: () => 42, outlets: [journal, live] })
  const { ipc: windowIpc, call } = windows()
  const router = createRouter(windowIpc, () => true, vi.fn())
  const subscribed: string[] = []
  routeEvents(
    router,
    { subscribe: (connection, names) => (subscribed.push(...names), live.subscribe(connection, names)), ack: live.ack },
    journal
  )
  const connection = coreConnectionIpc(() => {
    const pair = channelMain()
    ports.push(pair.port1, pair.port2)
    return pair
  })
  router.serve(connection, { build: BUILD, boot: { host: { id: 'linux' }, language: 'de' }, scopes })
  const coreApi = coreApiClient(
    () => connection.connect(BUILD),
    () => ({ host: { id: 'linux' }, language: 'de' })
  )
  const since = vi.fn<(events: readonly CoreEvent[]) => void>()
  const probeMain = defineMainPlugin(probe, {
    provides: ({ api, observeActivity }) => {
      const row = observeActivity?.(absolutePath('/a'), { kind: 'subscriptions', name: 'ticket' })
      api.events.on('ticket.moved', (event) => {
        row?.notify()
        seen.push(event)
      })
      return {
        async read(from: string) {
          if (from === 'start') return 'bereit'
          const read = await api.events.since(from as never)
          if (!('reason' in read)) since(read.events)
          return 'gelesen'
        }
      }
    },
    routes: (area, _context, { provided }) => ({
      kernprobe: area.area(probe.contract.kernprobe, { ping: (input) => provided.read(input) })
    })
  })
  const settings = createSettings({
    store: jsonSettings(fakeAppData()),
    broadcast: vi.fn(),
    log: { error: vi.fn(), info: vi.fn() }
  })
  const ledger = createActivityLedger()
  switchMainPlugins([probeMain], router, {}, { error: vi.fn() }, { settings, coreApi, trackActivity: ledger.start })
  return { sink, journal, settings, subscribed, since, call, ledger }
}

describe('API v1 im Haupt-Teil einer Kern-Erweiterung (erweiterungen/19, Kriterium 4)', () => {
  it('hört mit events.on und liest mit since über denselben Strom und dasselbe Journal; abgeschaltet hört sie nicht mehr', async () => {
    const seen: CoreEvent[] = []
    const { sink, journal, settings, subscribed, since, call, ledger } = core(seen)
    // Vor dem ersten Gebrauch keine API, kein Abo.
    expect(subscribed).toEqual([])

    expect(await call(ping.channel, 'start')).toBe('bereit')
    await vi.waitFor(() => expect(subscribed).toEqual(['ticket.moved']))
    sink.publish('ticket.moved', moved)
    sink.publish('ticket.moved', moved)
    await vi.waitFor(() => expect(seen).toHaveLength(2))
    expect(seen[0]).toEqual({ name: 'ticket.moved', id: eventIdOf('b1', 1), at: 42, payload: moved })

    expect(await call(ping.channel, eventIdOf('b1', 1))).toBe('gelesen')
    expect(since).toHaveBeenLastCalledWith([seen[1]])
    expect(journal.events.map((event) => event.name)).toEqual(['ticket.moved', 'ticket.moved'])

    settings.set('pluginSwitches', { kernprobe: 'off' })
    sink.publish('ticket.moved', moved)
    // Das dritte Ereignis erreicht den Kern (Journal), die abgeschaltete Probe nicht mehr.
    await vi.waitFor(() => expect(journal.events).toHaveLength(3))
    await new Promise((done) => setTimeout(done, 20))
    expect(seen).toHaveLength(2)
    expect(ledger.read('/a')).toMatchObject([
      {
        source: { owner: 'kernprobe', name: 'ticket', kind: 'subscriptions' },
        deliveries: 2,
        ended: expect.any(Number)
      }
    ])
    expect(ledger.read('/b')).toEqual([])
  })
})
