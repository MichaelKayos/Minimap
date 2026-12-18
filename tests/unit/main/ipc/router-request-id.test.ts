import * as v from 'valibot'
import { afterEach, beforeEach, describe, expect, it, vi, type MockInstance } from 'vitest'
import { message, request } from '@src/shared/contract/define'
import type { IpcEventLike, RouterIpc } from '@src/main/ports/app-shell'
import { folderLog } from '@src/main/diagnostics'
import { createRequestContext } from '@src/main/diagnostics/request-context'
import { createRouter } from '@src/main/ipc/router'
import { fakePage } from '@tests/fakes/connection'

/** Eine Zeile des Protokolls, wie JSON sie liefert. */
interface Entry {
  level: string
  operation: string
  requestId?: string
  [field: string]: unknown
}

/** Wie ipcMain: je Kanal ein Handler und ein Empfänger. */
function fakeIpc() {
  const handlers = new Map<string, (event: IpcEventLike, ...args: unknown[]) => unknown>()
  const listeners = new Map<string, (event: IpcEventLike, ...args: unknown[]) => void>()
  const ipc: RouterIpc<IpcEventLike> = {
    handle: (channel, handler) => void handlers.set(channel, handler),
    removeHandler: (channel) => void handlers.delete(channel),
    on: (channel, listener) => void listeners.set(channel, listener),
    removeListener: (channel) => void listeners.delete(channel)
  }
  return { ipc, handlers, listeners }
}

const fromApp: IpcEventLike = { sender: fakePage(1) }
const open = request('test.open', { in: v.string(), out: v.string() })
const write = message('test.write', { in: v.string() })

let stdout: MockInstance<typeof console.log>

beforeEach(() => {
  stdout = vi.spyOn(console, 'log').mockImplementation(() => {})
})

afterEach(() => vi.restoreAllMocks())

/** Router und Protokoll wie im Zusammenbau: beide teilen den Kontext der Vorgänge. */
function wired() {
  const { ipc, handlers, listeners } = fakeIpc()
  const requests = createRequestContext()
  const log = folderLog(undefined, { requestId: requests.current })
  const router = createRouter(
    ipc,
    (event) => event === fromApp,
    log.error,
    () => {},
    requests.run
  )
  const lines = (): Entry[] => stdout.mock.calls.map((call) => JSON.parse(String(call[0])) as Entry)
  return { router, log, handlers, listeners, lines }
}

const pause = () => new Promise((resolve) => setTimeout(resolve, 1))

describe('Kennung je Vorgang (architecture/120)', () => {
  it('gibt jeder Anfrage eine eigene Kennung, und jede Zeile währenddessen trägt sie, auch nach `await`', async () => {
    const { router, log, handlers, lines } = wired()
    router.handle(open, async (name) => {
      log.info('vorher', { name })
      await pause()
      log.info('nachher', { name })
      return name
    })

    log.info('außerhalb', {})
    await Promise.all([handlers.get('test.open')?.(fromApp, 'a'), handlers.get('test.open')?.(fromApp, 'b')])

    const [outside, ...inside] = lines()
    expect(outside).not.toHaveProperty('requestId')
    const idOf = (name: string) => new Set(inside.filter((line) => line['name'] === name).map((line) => line.requestId))
    expect(idOf('a').size).toBe(1)
    expect(idOf('b').size).toBe(1)
    expect([...idOf('a')][0]).toEqual(expect.any(String))
    expect([...idOf('a')][0]).not.toBe([...idOf('b')][0])
  })

  it('auch die Fehlerzeile des Routers zu einer Anfrage trägt ihre Kennung', async () => {
    const { router, log, handlers, lines } = wired()
    router.handle(open, async () => {
      log.info('im Handler', {})
      await pause()
      throw new Error('kaputt')
    })

    await Promise.resolve(handlers.get('test.open')?.(fromApp, 'a')).catch(() => undefined)

    const [inHandler, failed] = lines()
    expect(failed).toMatchObject({ level: 'error', operation: 'Anfrage test.open' })
    expect(failed?.requestId).toBe(inHandler?.requestId)
    expect(failed?.requestId).toEqual(expect.any(String))
  })

  it('eine Nachricht bekommt ebenso eine Kennung', async () => {
    const { router, log, listeners, lines } = wired()
    router.on(write, async () => {
      await pause()
      log.info('geschrieben', {})
    })

    listeners.get('test.write')?.(fromApp, 'x')
    await vi.waitFor(() => expect(lines()).toHaveLength(1))

    expect(lines()[0]?.requestId).toEqual(expect.any(String))
  })
})
