/**
 * Rundlauf eigener Ereignisse über einen echten MessagePort (erweiterungen/16, Q30, Q32): der echte Router mit den
 * Routen `events.*`, `extension-events.*` und `extension-host.*`, Sink, Journal und Abos auf der einen Seite, der
 * Erweiterungs-Host (`runHost` über `hostOver`) mit zwei Probe-Erweiterungen auf der anderen, ein `MessageChannel` von Node in der
 * Form von Electron dazwischen. Die erste empfängt `ticket.moved` und sendet ein eigenes Ereignis; die zweite nutzt
 * sie (`uses`) und empfängt es. Der Kern hat ihm `id` und `at` gegeben und es ins Journal geschrieben.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { eventIdOf } from '@src/shared/brands'
import type { CoreEvent } from '@src/shared/contract/events'
import { portStream } from '@src/shared/contract/message-port'
import type { ExtensionContext } from '@src/shared/extension-api/api'
import { readManifest, type ExtensionManifest } from '@src/shared/extension-api/manifest'
import { createExtensionEvents } from '@src/main/ipc/plugins/extension-events'
import { createRouter } from '@src/main/ipc/router'
import { routeEvents } from '@src/main/ipc/routes/events'
import { routeExtensionEvents } from '@src/main/ipc/routes/extension-events'
import { routeExtensionHost } from '@src/main/ipc/routes/extension-host'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { createEventSink, liveEvents } from '@src/main/page/event-sink'
import type { RouterIpc } from '@src/main/ports/app-shell'
import type { Connection } from '@src/main/ports/connection'
import type { ConnectionIpc, OpenedStream } from '@src/main/ports/connection-ipc'
import { hostOver } from '@tests/connection-ipc/host-run'
import { channelMain, type NodePortMain } from '@tests/connection-ipc/node-port'
import { memoryJournal } from '@tests/fakes/event-journal'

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

function manifest(json: Record<string, unknown>): ExtensionManifest {
  const read = readManifest({ name: 'Probe', version: '1.0.0', minAppVersion: '0.1.0', ...json })
  if ('reason' in read) throw new Error(read.issues.join(', '))
  return read.manifest
}

const manifests: Record<string, ExtensionManifest> = {
  probe: manifest({
    id: 'probe',
    main: 'main.js',
    events: { verschoben: { title: 'moved', payload: { ticket: { type: 'id' }, to: { type: 'id' } } } },
    // Beide starten beim ersten Ereignis, auf das sie hören (erweiterungen/19).
    activation: { events: ['ticket.moved'] },
    messages: { en: { moved: 'Ticket moved' } }
  }),
  zweite: manifest({
    id: 'zweite',
    main: 'main.js',
    uses: ['probe'],
    activation: { events: ['ext.probe.verschoben'] },
    messages: { en: {} }
  })
}

/** Die Bündel der beiden Haupt-Teile; `seen` hält, was die zweite empfängt. */
function modules(seen: CoreEvent[]) {
  return {
    probe: {
      activate({ api, own }: ExtensionContext) {
        own(
          api.events.on('ticket.moved', ({ payload }) => {
            void api.events.publish('ext.probe.verschoben', { ticket: payload.ticket, to: payload.to })
          })
        )
      }
    },
    zweite: {
      activate({ api, own }: ExtensionContext) {
        own(api.events.on('ext.probe.verschoben', (event) => void seen.push(event)))
      }
    }
  } as Record<string, unknown>
}

/** Kern und Host über einen echten Port, der Host mit beiden Probe-Erweiterungen. */
async function hosted(seen: CoreEvent[]) {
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
  const catalog = createExtensionEvents({
    running: (id) => manifests[id],
    runningFor: async (sender, id) => {
      const manifest = manifests[id]
      return sender.kind === 'extension-host' && manifest
        ? { manifest, origin: { version: 1, environment: null } }
        : undefined
    },
    sink
  })
  const subscribed: string[] = []
  const router = createRouter(noWindows, () => false, vi.fn())
  const counting = {
    subscribe: (connection: Connection, names: Parameters<typeof live.subscribe>[1]) => {
      subscribed.push(...names)
      live.subscribe(connection, names)
    },
    ack: live.ack
  }
  routeEvents(router, counting, journal, catalog)
  routeExtensionEvents(router, catalog)
  routeExtensionHost(router, {
    parts: async () =>
      Object.values(manifests).map((one) => ({ key: one.id, id: one.id, manifest: one, code: one.id })),
    startsAtOnce: () => false,
    cursor: () => undefined,
    enter: () => {},
    failed: () => {},
    reply: () => {},
    alive: () => {}
  })
  router.serve(ipc, { build: BUILD, boot: { host: { id: 'linux' }, language: 'de' }, scopes })

  const { port1, port2 } = channelMain()
  ports.push(port1, port2)
  accept?.({ kind: 'extension-host', ...portStream(port1) })
  void hostOver(port2, BUILD, modules(seen))
  return { sink, journal, subscribed }
}

describe('Eigene Ereignisse im Rundlauf über den MessagePort (erweiterungen/16)', () => {
  it('die Probe empfängt ticket.moved und sendet ext.probe.verschoben; die zweite Erweiterung empfängt es', async () => {
    const seen: CoreEvent[] = []
    const { sink, journal, subscribed } = await hosted(seen)
    await vi.waitFor(() => expect(subscribed).toEqual(['ticket.moved', 'ext.probe.verschoben']))

    sink.publish('ticket.moved', {
      environment: '/repo' as never,
      ticket: '.scratch/a/issues/01.md' as never,
      from: 'todo' as never,
      to: 'review' as never
    })

    await vi.waitFor(() => expect(seen).toHaveLength(1))
    expect(seen[0]).toEqual({
      name: 'ext.probe.verschoben',
      id: eventIdOf('b1', 2),
      at: 42,
      origin: { version: 1, environment: null },
      payload: { ticket: '.scratch/a/issues/01.md', to: 'review' }
    })
    expect(journal.events.map((event) => event.name)).toEqual(['ticket.moved', 'ext.probe.verschoben'])
  })
})
