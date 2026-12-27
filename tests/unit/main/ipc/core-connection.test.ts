/**
 * Die Verbindung der Kern-Erweiterungen im Prozess (erweiterungen/19, Frage 3): ein Kanalpaar wie `MessageChannelMain`
 * (`channelMain`), der echte Router mit `serve` und der Ausgang der Ereignisse. Sie meldet sich als Art
 * `extension-host` mit der Marke `core` an, bekommt `welcome` mit eigener Kennung und wird nie wegen
 * `slow-consumer` getrennt.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { eventIdOf } from '@src/shared/brands'
import { coreConnectionIpc } from '@src/main/adapters/electron/core-connection'
import { createRouter } from '@src/main/ipc/router'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { liveEvents } from '@src/main/page/event-sink'
import type { RouterIpc } from '@src/main/ports/app-shell'
import type { Connection } from '@src/main/ports/connection'
import type { OpenedStream } from '@src/main/ports/connection-ipc'
import { channelMain, type NodePortMain } from '@tests/connection-ipc/node-port'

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
const boot = { host: { id: 'linux' as const }, language: 'de' as const }

function pair() {
  const made = channelMain()
  ports.push(made.port1, made.port2)
  return made
}

describe('Verbindung der Kern-Erweiterungen im Prozess (erweiterungen/19)', () => {
  it('meldet sich erst mit connect an, als extension-host mit Marke core; ein später Router bekommt sie nachgereicht', async () => {
    const channel = vi.fn(pair)
    const ipc = coreConnectionIpc(channel)
    const early: OpenedStream[] = []
    ipc.onConnection((stream) => early.push(stream))
    expect(channel).not.toHaveBeenCalled()

    const connecting = ipc.connect(BUILD)
    expect(ipc.connect(BUILD)).toBe(connecting)
    expect(early.map(({ kind, core }) => ({ kind, core }))).toEqual([{ kind: 'extension-host', core: true }])

    const opened: Connection[] = []
    const router = createRouter(noWindows, () => false, vi.fn())
    router.serve(ipc, { build: BUILD, boot, scopes: createConnectionScopes(vi.fn()), opened: (c) => opened.push(c) })
    const session = await connecting
    expect('reason' in session).toBe(false)
    expect(opened.map(({ id, kind, core }) => ({ id, kind, core }))).toEqual([
      { id: 'core-1', kind: 'extension-host', core: true }
    ])
    expect(opened[0]?.disconnect).toBeUndefined()
    expect(channel).toHaveBeenCalledTimes(1)
  })

  it('ein anderer Build wird abgelehnt', async () => {
    const ipc = coreConnectionIpc(pair)
    const router = createRouter(noWindows, () => false, vi.fn())
    router.serve(ipc, { build: BUILD, boot, scopes: createConnectionScopes(vi.fn()) })
    expect(await ipc.connect('anderer')).toEqual({ reason: 'build-mismatch' })
  })

  it('wird nie wegen slow-consumer getrennt, wie ein Fenster', async () => {
    const ipc = coreConnectionIpc(pair)
    const scopes = createConnectionScopes(vi.fn())
    const live = liveEvents(scopes.scopeOf, 1)
    const slow = vi.fn()
    live.onSlowConsumer(slow)
    let connection: Connection | undefined
    const router = createRouter(noWindows, () => false, vi.fn())
    router.serve(ipc, { build: BUILD, boot, scopes, opened: (c) => (connection = c) })
    const session = await ipc.connect(BUILD)
    if ('reason' in session) throw new Error(session.reason)
    const received: unknown[] = []
    void session.transport.on('ticket.moved', (value) => received.push(value))
    live.subscribe(connection!, ['ticket.moved'])
    const payload = { environment: '/repo', ticket: '.scratch/a/issues/01.md', from: 'todo', to: 'review' }
    for (const n of [1, 2, 3]) live.deliver({ name: 'ticket.moved', id: eventIdOf('b1', n), at: n, payload } as never)
    await vi.waitFor(() => expect(received).toHaveLength(3))
    expect(slow).not.toHaveBeenCalled()
    expect(connection?.isClosed()).toBe(false)
  })
})
