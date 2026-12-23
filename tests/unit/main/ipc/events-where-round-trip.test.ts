/**
 * Abo mit `where` über eine Verbindung über Rahmen mit dem echten Router (architecture/124): Der Kern filtert vor dem
 * Versand, ein Filter, der nicht zur Nutzlast passt, ist `invalid-where`. Ein Abo auf das Ereignis einer
 * Kern-Erweiterung, die nicht läuft, gilt trotzdem: Nach dem Einschalten kommt es ohne neue Anmeldung.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import * as v from 'valibot'
import { columnId } from '@src/shared/contract/events/ticket'
import { entry } from '@src/shared/contract/values'
import { absolutePath } from '@src/shared/brands'
import { createApi } from '@src/shared/contract/client'
import type { CoreEvent } from '@src/shared/contract/events'
import { connectFrames } from '@src/shared/contract/frame-transport'
import { portStream } from '@src/shared/contract/message-port'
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

const move = (sink: ReturnType<typeof createEventSink>, ticket: string, to: string) =>
  sink.publish('ticket.moved', {
    environment: absolutePath('/repo'),
    ticket: v.parse(entry, ticket),
    from: v.parse(columnId, 'build'),
    to: v.parse(columnId, to)
  })

describe('events.on mit where über Rahmen', () => {
  it('über die Verbindung kommt nur, was zum Filter passt', async () => {
    const { api, client, live, sink } = await core()
    const arrived: string[] = []
    void client.transport.on('ticket.moved', (event) => arrived.push((event as CoreEvent).id))
    const seen: string[] = []
    api.events.on('ticket.moved', ({ payload }) => seen.push(payload.ticket), { where: { to: 'verify' } })
    await vi.waitFor(() => expect(live.count()).toBe(1))

    move(sink, 'a.md', 'build')
    move(sink, 'b.md', 'verify')

    await vi.waitFor(() => expect(seen).toEqual(['b.md']))
    expect(arrived).toEqual(['b1:2'])
  })

  it('ein Filter mit einem Feld, das die Nutzlast nicht hat, ist invalid-where und abonniert nichts', async () => {
    const { client, live } = await core()

    const answer = await client.transport.invoke('events.subscribe', {
      names: ['ticket.moved'],
      where: { sessionId: 's1' }
    })

    expect(answer).toEqual({ refused: [{ name: 'ticket.moved', reason: 'invalid-where' }] })
    expect(live.count()).toBe(0)
  })

  it('läuft die Kern-Erweiterung nicht, gilt das Abo trotzdem: Nach dem Einschalten kommt ihr Ereignis', async () => {
    const { api, state, probe } = await core()
    state.running = false
    const seen: CoreEvent[] = []
    api.events.on('probe.done' as never, (event: CoreEvent) => seen.push(event))
    await new Promise((resolve) => setTimeout(resolve, 20))

    state.running = true
    probe()

    await vi.waitFor(() => expect(seen.map(({ name }) => name)).toEqual(['probe.done']))
  })
})
