/**
 * Stellvertreter für Electron beim MessagePort-Adapter des Erweiterungs-Hosts
 * (architecture/115): `MessageChannelMain` als `MessageChannel` von Node
 * (`channelMain`), der `utilityProcess` als Ersatz (`fakeSpawn`) oder als
 * Worker-Thread (`workerSpawn`), der wirklich endet. Was nur Electron belegen
 * kann (Nachricht vor dem Schließen kommt über `MessagePortMain` an, `exit`
 * nach einem Absturz), prüft der E2E-Test aus erweiterungen/12.
 */
import { EventEmitter } from 'node:events'
import { Worker } from 'node:worker_threads'
import { vi } from 'vitest'
import { PROTOCOL } from '@src/shared/contract/frames'
import type { HostChild, HostSpawn } from '@src/main/adapters/electron/extension-host-port'
import { channelMain, type NodePortMain } from './node-port'

/** Ein gestarteter Prozess, nachgebaut: Was er bekommt, liegt in `received`; `crash` beendet ihn. */
export class FakeChild extends EventEmitter implements HostChild<NodePortMain> {
  readonly received: Array<{ message: unknown; transfer: NodePortMain[] }> = []
  readonly kill = vi.fn(() => true)
  /** stderr des Prozesses: `emit('data', …)` schreibt hinein. */
  readonly stderr = new EventEmitter()
  postMessage(message: unknown, transfer: NodePortMain[]): void {
    this.received.push({ message, transfer })
  }
  crash(code = 1): void {
    this.emit('exit', code)
  }
}

/** Ersatz für Electron; `closeAll` schließt jedes Kanalpaar (in `afterEach`). */
export function fakeSpawn() {
  const children: FakeChild[] = []
  const ports: NodePortMain[] = []
  const spawn: HostSpawn<NodePortMain> = {
    channel() {
      const pair = channelMain()
      ports.push(pair.port1, pair.port2)
      return pair
    },
    fork() {
      const child = new FakeChild()
      children.push(child)
      return child
    }
  }
  /** Die Seite des Kanalpaars, die der zuletzt gestartete Prozess bekommen hat. */
  const childPort = (): NodePortMain => {
    const port = children.at(-1)?.received[0]?.transfer[0]
    if (!port) throw new Error('kein Port übergeben')
    return port
  }
  const closeAll = (): void => {
    for (const port of ports.splice(0)) port.close()
  }
  return { spawn, children, childPort, closeAll }
}

/** Ein Thread, der mit dem Build aus der Übergabe grüßt und beim welcome wirft: wie ein Host-Prozess, der abstürzt. */
const crashingHost = `
  const { parentPort } = require('node:worker_threads')
  parentPort.once('message', ({ message, port }) => {
    port.on('message', (data) => {
      if (data && data.frame && data.frame.type === 'welcome') throw new Error('Absturz')
    })
    port.postMessage({ frame: { type: 'hello', protocol: ${PROTOCOL}, build: message.build } })
  })`

/** Der Host als Worker-Thread, der nach dem welcome abstürzt; `exited` meldet den Code des ersten Threads. */
export function workerSpawn() {
  const workers: Worker[] = []
  let exit: (code: number) => void = () => {}
  const exited = new Promise<number>((resolve) => (exit = resolve))
  const spawn: HostSpawn<NodePortMain> = {
    channel: channelMain,
    fork() {
      const worker = new Worker(crashingHost, { eval: true })
      worker.on('error', () => {})
      if (workers.length === 0) worker.once('exit', exit)
      workers.push(worker)
      return {
        postMessage: (message, [port]) => {
          if (!port) return
          const { raw } = port
          worker.postMessage({ message, port: raw }, [raw])
        },
        once: (event, listener) => worker.once(event, listener),
        kill: () => {
          void worker.terminate()
          return true
        }
      }
    }
  }
  return { spawn, exited }
}
