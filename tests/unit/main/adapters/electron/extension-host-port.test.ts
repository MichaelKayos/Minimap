/**
 * Der MessagePort-Adapter für den Erweiterungs-Host (architecture/115, ADR 0024).
 * Electron gibt es in Vitest nicht: Stellvertreter aus
 * `tests/connection-ipc/host-spawn.ts` (Kanal von Node, Ersatz oder Worker-Thread
 * für den `utilityProcess`). Der Rundlauf mit dem echten Router, der Transport
 * und das Ende des Bereichs stehen in `tests/unit/main/ipc/extension-host-port.test.ts`.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'

const electron = vi.hoisted(() => ({ fork: vi.fn(() => ({ kind: 'utility' })) }))
vi.mock('electron', () => ({
  MessageChannelMain: class {
    readonly port1 = { side: 1 }
    readonly port2 = { side: 2 }
  },
  utilityProcess: { fork: electron.fork }
}))

import type { CloseReason } from '@src/shared/contract/frames'
import { portStream } from '@src/shared/contract/message-port'
import type { OpenedStream } from '@src/main/ports/connection-ipc'
import { electronHostSpawn, extensionHostIpc } from '@src/main/adapters/electron/extension-host-port'
import { connectionIpcConformance } from '@tests/connection-ipc/conformance'
import { fakeSpawn, workerSpawn } from '@tests/connection-ipc/host-spawn'

const BUILD = 'build-1'
const cleanups: Array<() => void> = []
afterEach(() => {
  for (const cleanup of cleanups.splice(0)) cleanup()
})

function spawned() {
  const fake = fakeSpawn()
  cleanups.push(fake.closeAll)
  return fake
}

connectionIpcConformance('MessagePort zum Erweiterungs-Host', () => {
  const { spawn, childPort } = spawned()
  const ipc = extensionHostIpc(spawn)
  return {
    ipc,
    open() {
      ipc.start(BUILD)
      return portStream(childPort())
    }
  }
})

/** Die Seite des Kerns an der zuletzt angemeldeten Verbindung, mit dem, was an ihr ankommt. */
function listened(ipc: ReturnType<typeof extensionHostIpc>) {
  const seen: { stream?: OpenedStream; frames: unknown[]; reasons: CloseReason[] } = { frames: [], reasons: [] }
  ipc.onConnection((stream) => {
    seen.stream = stream
    stream.receive({
      frame: (value) => void seen.frames.push(value),
      closed: (reason) => void seen.reasons.push(reason)
    })
  })
  return seen
}

describe('MessagePort-Adapter für den Erweiterungs-Host', () => {
  it('gibt die eine Seite des Kanalpaars nur dem Prozess, den start selbst gestartet hat, mit dem Build', () => {
    const { spawn, children } = spawned()
    const announced = vi.fn()
    const ipc = extensionHostIpc(spawn)
    ipc.onConnection(announced)

    ipc.start(BUILD)
    ipc.start(BUILD)

    expect(children).toHaveLength(2)
    for (const child of children) {
      expect(child.received).toHaveLength(1)
      expect(child.received[0]?.message).toEqual({ build: BUILD })
      expect(child.received[0]?.transfer).toHaveLength(1)
    }
    expect(children[0]?.received[0]?.transfer[0]).not.toBe(children[1]?.received[0]?.transfer[0])
    expect(announced).toHaveBeenCalledTimes(2)
    expect(announced.mock.calls[0]?.[0]).toMatchObject({ kind: 'extension-host' })
  })

  it('Rahmen des Prozesses kommen an der angemeldeten Verbindung an', async () => {
    const { spawn, childPort } = spawned()
    const ipc = extensionHostIpc(spawn)
    const seen = listened(ipc)

    ipc.start(BUILD)
    portStream(childPort()).post({ type: 'hello' })

    await vi.waitFor(() => expect(seen.frames).toEqual([{ type: 'hello' }]))
  })

  it('stürzt der Prozess ab, endet die Verbindung, auch wenn der Port nichts meldet', () => {
    const { spawn, children } = spawned()
    const ipc = extensionHostIpc(spawn)
    const seen = listened(ipc)
    ipc.start(BUILD)

    children[0]?.crash()

    expect(seen.reasons).toEqual(['closed'])
  })

  it('schließt der Port des Prozesses, endet die Verbindung', async () => {
    const { spawn, childPort } = spawned()
    const ipc = extensionHostIpc(spawn)
    const seen = listened(ipc)
    ipc.start(BUILD)

    childPort().close()

    await vi.waitFor(() => expect(seen.reasons).toEqual(['closed']))
  })

  it('der Abbau von start schließt die Verbindung und beendet den Prozess', () => {
    const { spawn, children } = spawned()
    const ipc = extensionHostIpc(spawn)
    const seen = listened(ipc)
    const running = ipc.start(BUILD)

    running.dispose()

    expect(seen.reasons).toEqual(['closed'])
    expect(children[0]?.kill).toHaveBeenCalled()
  })

  it('endet der Prozess von selbst, meldet onExit den Code und das Ende von stderr (erweiterungen/12)', () => {
    const { spawn, children } = spawned()
    const ipc = extensionHostIpc(spawn)
    const running = ipc.start(BUILD)
    const exits = vi.fn()
    running.onExit(exits)

    children[0]?.stderr.emit('data', Buffer.from('x'.repeat(3000)))
    children[0]?.stderr.emit('data', Buffer.from('Fehler am Ende'))
    children[0]?.crash()

    expect(exits).toHaveBeenCalledTimes(1)
    const [code, tail] = exits.mock.calls[0] ?? []
    expect(code).toBe(1)
    expect(tail).toMatch(/Fehler am Ende$/)
    expect(String(tail).length).toBeLessThanOrEqual(2000)
  })

  it('nach dem Abbau meldet onExit nichts: Das Ende war gewollt', () => {
    const { spawn, children } = spawned()
    const ipc = extensionHostIpc(spawn)
    const running = ipc.start(BUILD)
    const exits = vi.fn()
    running.onExit(exits)

    running.dispose()
    children[0]?.crash()

    expect(exits).not.toHaveBeenCalled()
  })

  it('ein Worker-Thread, der abstürzt, beendet die Verbindung', async () => {
    const { spawn, exited } = workerSpawn()
    const ipc = extensionHostIpc(spawn)
    const seen = listened(ipc)

    ipc.start(BUILD)
    await vi.waitFor(() => expect(seen.frames).toHaveLength(1))
    seen.stream?.post({
      type: 'welcome',
      connection: 'extension-host:1',
      boot: { host: { id: 'linux' }, language: 'de' }
    })

    expect(await exited).toBe(1)
    await vi.waitFor(() => expect(seen.reasons).toEqual(['closed']))
  })

  it('Electron: ein Kanalpaar aus MessageChannelMain und ein utilityProcess mit dem Einstieg des Hosts', () => {
    const spawn = electronHostSpawn('/app/out/main/extension-host.js')

    expect(spawn.channel()).toMatchObject({ port1: { side: 1 }, port2: { side: 2 } })
    expect(spawn.fork()).toEqual({ kind: 'utility' })
    // stderr fürs Protokoll beim Absturz; stdout liest niemand, eine Leitung dafür könnte volllaufen.
    expect(electron.fork).toHaveBeenCalledWith('/app/out/main/extension-host.js', [], {
      serviceName: 'Minimap Extension Host',
      stdio: ['ignore', 'ignore', 'pipe']
    })
  })
})
