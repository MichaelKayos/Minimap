/**
 * Ereignisse einer Kern-Erweiterung über den echten Router (architecture/123, ADR 0033): Die Probe `probe` steht mit
 * `probe.done` in der Liste der Kern-Erweiterungen. Ihr Ereignis steht im Katalog, im Manifest des Vertrags und wird
 * aus dem Journal gelesen, ohne zweite Liste. Läuft sie nicht, nennt `events.subscribe` den Namen mit Grund (das Abo
 * gilt trotzdem, architecture/124), und `events.since` überspringt ihre alten Zeilen ohne `expired`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { eventIdOf } from '@src/shared/brands'
import { createApi } from '@src/shared/contract/client'
import { coreEventNames, coreEventSchema, eventOwner, type CoreEvent } from '@src/shared/contract/events'
import { connectFrames } from '@src/shared/contract/frame-transport'
import { contractManifest } from '@src/shared/contract/manifest'
import { portStream } from '@src/shared/contract/message-port'
import { parseJournalLine } from '@src/main/adapters/event-journal/read'
import { pluginEventCatalog, publishPluginEvent } from '@src/main/ipc/plugins/plugin-events'
import { createRouter } from '@src/main/ipc/router'
import { routeEvents } from '@src/main/ipc/routes/events'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createEventSink, liveEvents } from '@src/main/page/event-sink'
import type { RouterIpc } from '@src/main/ports/app-shell'
import type { Connection } from '@src/main/ports/connection'
import type { ConnectionIpc, OpenedStream } from '@src/main/ports/connection-ipc'
import { channelMain, type NodePortMain } from '@tests/connection-ipc/node-port'
import { memoryJournal } from '@tests/fakes/event-journal'
import { sid } from '@tests/fakes/session-id'

vi.mock('@src/shared/plugins', async () => (await import('@tests/support/event-probe')).withEventProbe())

const ports: NodePortMain[] = []
afterEach(() => {
  for (const port of ports.splice(0)) port.close()
})

const noWindows: RouterIpc<{ sender: Connection }> = {
  handle: () => {},
  removeHandler: () => {},
  on: () => {},
  removeListener: () => {}
}

const BUILD = 'build-1'
const done = { environment: '/repo', result: 'passed' }

/** Der Kern mit Router, Sink, Journal und Abos; ob die Probe läuft, sagt `state.running`. */
async function core() {
  const state = { running: true }
  let accept: ((stream: OpenedStream) => void) | undefined
  const ipc: ConnectionIpc = {
    onConnection(listener) {
      accept = listener
      return { dispose: () => {} }
    }
  }
  const scopes = createConnectionScopes(vi.fn())
  const live = liveEvents(scopes.scopeOf)
  const journal = memoryJournal()
  const sink = createEventSink({ boot: 'b1', now: () => 42, outlets: [journal, live] })
  const router = createRouter(noWindows, () => false, vi.fn())
  routeEvents(
    router,
    live,
    journal,
    pluginEventCatalog(() => state.running)
  )
  router.serve(ipc, { build: BUILD, boot: { host: { id: 'linux' }, language: 'de' }, scopes })
  const { port1, port2 } = channelMain()
  ports.push(port1, port2)
  accept?.({ kind: 'extension-host', ...portStream(port1) })
  const client = await connectFrames(portStream(port2), { build: BUILD })
  if ('reason' in client) throw new Error(client.reason)
  const probe = () => publishPluginEvent(sink, 'probe', 'probe.done', done)
  return { api: createApi(client.transport), client, live, sink, state, probe }
}

describe('Katalog aus Kern und Kern-Erweiterungen, ohne zweite Liste', () => {
  it('das Ereignis der Probe steht im Katalog, gehört ihr und steht im Manifest des Vertrags', () => {
    expect(coreEventNames).toContain('probe.done')
    expect(coreEventNames).toContain('session.ended')
    expect(eventOwner('probe.done')).toBe('probe')
    expect(eventOwner('session.ended')).toBe('core')
    expect(contractManifest()['probe.done']).toMatchObject({
      kind: 'event',
      output: { description: 'A probe finished its work.' }
    })
  })

  it('das Journal liest seine Zeile wie jede des Katalogs; eine andere Nutzlast nicht', () => {
    const line = { name: 'probe.done', id: 'b1:1', at: 42, payload: done }
    expect(parseJournalLine(JSON.stringify(line))).toEqual(line)
    expect(v.is(coreEventSchema, line)).toBe(true)
    expect(parseJournalLine(JSON.stringify({ ...line, payload: { ...done, result: 'maybe' } }))).toBeUndefined()
  })
})

describe('events.subscribe und events.since für eine Kern-Erweiterung', () => {
  it('läuft sie, kommt ihr Ereignis über events.on an', async () => {
    const { api, live, probe } = await core()
    const seen: CoreEvent[] = []
    api.events.on('probe.done' as never, (event: CoreEvent) => seen.push(event))
    await vi.waitFor(() => expect(live.count()).toBe(1))

    expect(probe()).toEqual({ id: 'b1:1' })

    await vi.waitFor(() => expect(seen.map(({ name }) => name)).toEqual(['probe.done']))
  })

  it('läuft sie nicht, nennt die Antwort den Namen mit Grund; die übrigen Namen gelten', async () => {
    const { client, live, state } = await core()
    state.running = false

    const answer = await client.transport.invoke('events.subscribe', { names: ['probe.done', 'session.ended'] })

    expect(answer).toEqual({ refused: [{ name: 'probe.done', reason: 'not-running' }] })
    expect(live.count()).toBe(1)
  })

  it('ein Name mit Grund wird bei der nächsten Anmeldung neu gefragt', async () => {
    const { api, client, live, state, probe } = await core()
    const invoke = vi.spyOn(client.transport, 'invoke')
    state.running = false
    const seen: CoreEvent[] = []
    api.events.on('probe.done' as never, (event: CoreEvent) => seen.push(event))
    await vi.waitFor(() => expect(invoke).toHaveBeenCalledTimes(1))
    await invoke.mock.results[0]?.value
    await new Promise((resolve) => setTimeout(resolve, 0))

    state.running = true
    api.events.on('probe.done' as never, () => {})
    await vi.waitFor(() => expect(invoke).toHaveBeenCalledTimes(2))
    expect(await invoke.mock.results[1]?.value).toEqual({ refused: [] })
    expect(live.count()).toBe(1)
    probe()

    await vi.waitFor(() => expect(seen).toHaveLength(1))
  })

  it('events.since überspringt die Zeilen einer Kern-Erweiterung, die nicht läuft, ohne expired', async () => {
    const { api, sink, state, probe } = await core()
    sink.publish('session.ended', { sessionId: sid('s1'), kind: 'cli' })
    probe()
    sink.publish('session.ended', { sessionId: sid('s2'), kind: 'cli' })
    probe()
    state.running = false

    const read = await api.events.since(eventIdOf('b1', 1))
    expect(read).toEqual({
      events: [{ name: 'session.ended', id: 'b1:3', at: 42, payload: { sessionId: 's2', kind: 'cli' } }],
      more: false
    })
    // Ein Cursor auf eine übersprungene Zeile gilt weiter.
    expect(await api.events.since(eventIdOf('b1', 2))).toMatchObject({ more: false })

    state.running = true
    expect(await api.events.since(eventIdOf('b1', 3))).toMatchObject({ events: [{ name: 'probe.done', id: 'b1:4' }] })
  })
})
