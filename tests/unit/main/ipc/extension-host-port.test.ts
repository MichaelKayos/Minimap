/**
 * Der echte Router hinter dem MessagePort-Adapter des Erweiterungs-Hosts
 * (architecture/115, ADR 0024): Die Clientseite (`connectFrames` über
 * `portStream`) besteht die Suite der Transporte, und endet der Prozess, endet
 * der Bereich seiner Verbindung. Electron vertreten die Helfer aus
 * `tests/connection-ipc/host-spawn.ts`; den echten `utilityProcess` belegt erst
 * der E2E-Test aus erweiterungen/12.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ MessageChannelMain: class {}, utilityProcess: {} }))

import { connectFrames } from '@src/shared/contract/frame-transport'
import { portStream } from '@src/shared/contract/message-port'
import { createRouter } from '@src/main/ipc/router'
import type { RouterIpc } from '@src/main/ports/app-shell'
import type { Connection } from '@src/main/ports/connection'
import { extensionHostIpc, type HostSpawn } from '@src/main/adapters/electron/extension-host-port'
import { fakeSpawn, workerSpawn } from '@tests/connection-ipc/host-spawn'
import type { NodePortMain } from '@tests/connection-ipc/node-port'
import { area, transportConformance, type TransportUnderTest } from '@tests/unit/shared/contract/transport-conformance'

const BUILD = 'build-1'
const boot = { host: { id: 'linux' }, language: 'de' } as const
const noWindows: RouterIpc<{ sender: Connection }> = {
  handle: () => {},
  removeHandler: () => {},
  on: () => {},
  removeListener: () => {}
}
const forHost = { clients: ['window', 'extension-host'] } as const

const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

/** Ein Router, der den Adapter liest, und was er von Verbindungen sieht. */
function serving(spawn: HostSpawn<NodePortMain>) {
  const ipc = extensionHostIpc(spawn)
  const router = createRouter(noWindows, () => false, vi.fn())
  const endScopeOf = vi.fn<(connection: Pick<Connection, 'id'>) => void>()
  const connections: Connection[] = []
  router.serve(ipc, {
    build: BUILD,
    boot,
    scopes: { endScopeOf },
    opened: (connection) => void connections.push(connection)
  })
  return { ipc, router, endScopeOf, connections }
}

async function overPort(): Promise<TransportUnderTest> {
  const fake = fakeSpawn()
  cleanups.push(fake.closeAll)
  const { ipc, router, connections } = serving(fake.spawn)
  ipc.start(BUILD)
  const connected = await connectFrames(portStream(fake.childPort()), { build: BUILD })
  if ('reason' in connected) throw new Error(connected.reason)
  return {
    transport: connected.transport,
    handle(channel, handler) {
      if (channel === area.ask.channel) router.handle({ ...area.ask, ...forHost }, (input) => String(handler(input)))
      else router.on({ ...area.note, ...forHost }, (input) => void handler(input))
    },
    emit: (channel, value) => connections[0]?.send(channel, value)
  }
}

transportConformance('MessagePort zum Erweiterungs-Host, echter Router', overPort)

describe('Erweiterungs-Host über den MessagePort am echten Router', () => {
  it('stürzt der Prozess ab, endet die Verbindung und ihr Bereich', async () => {
    const fake = fakeSpawn()
    cleanups.push(fake.closeAll)
    const { ipc, endScopeOf, connections } = serving(fake.spawn)
    ipc.start(BUILD)
    const connected = await connectFrames(portStream(fake.childPort()), { build: BUILD })
    expect('reason' in connected).toBe(false)

    fake.children[0]?.crash()

    await vi.waitFor(() => expect(endScopeOf).toHaveBeenCalledWith(connections[0]))
    expect(connections[0]?.isClosed()).toBe(true)
  })

  it('ein Worker-Thread, der nach dem welcome abstürzt, beendet die Verbindung und ihren Bereich', async () => {
    const { spawn, exited } = workerSpawn()
    const { ipc, endScopeOf, connections } = serving(spawn)

    ipc.start(BUILD)

    expect(await exited).toBe(1)
    await vi.waitFor(() => expect(endScopeOf).toHaveBeenCalledTimes(1))
    expect(connections).toHaveLength(1)
    expect(endScopeOf).toHaveBeenCalledWith(connections[0])
    expect(connections[0]?.isClosed()).toBe(true)
  })
})
