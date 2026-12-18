import { PassThrough } from 'node:stream'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { devtools, until } from '../../../scripts/lib/devtools.mjs'

const own = 'ws://127.0.0.1:51312/devtools/browser/eigene'
const tab = { type: 'page', id: 'a', webSocketDebuggerUrl: 'ws://127.0.0.1:51312/devtools/page/a' }

function browser() {
  const stderr = new PassThrough()
  const app: { stderr: PassThrough; exitCode: number | null; signalCode: null } = {
    stderr,
    exitCode: null,
    signalCode: null
  }
  const { targets, page, connect } = devtools(app)
  const request = vi.fn<typeof fetch>()
  vi.stubGlobal('fetch', request)
  stderr.end(`DevTools listening on ${own}\r\n`)
  return { app, targets, request, page, connect }
}

function fakeSocket(opens: boolean, send = vi.fn()) {
  const close = vi.fn()
  class Socket extends EventTarget {
    static OPEN = 1
    readyState = Socket.OPEN
    onopen?: () => void
    close = close
    send = send

    constructor() {
      super()
      if (opens) queueMicrotask(() => this.onopen?.())
    }
  }
  vi.stubGlobal('WebSocket', Socket)
  return close
}

async function connectedPage() {
  const { request, connect } = browser()
  const send = vi.fn()
  fakeSocket(true, send)
  request.mockResolvedValueOnce(Response.json({ webSocketDebuggerUrl: own }))
  const view = await connect(tab)
  return { view, send, connect }
}

describe('Fenster der gestarteten App (infrastructure/17)', () => {
  afterEach(() => {
    vi.useRealTimers()
    vi.unstubAllGlobals()
  })

  it('fragt nur den gemeldeten Port ab und gibt nur Seiten der eigenen Instanz zurück', async () => {
    const { targets, request } = browser()
    request.mockResolvedValueOnce(Response.json([{ type: 'worker' }, { type: 'page', id: 'a' }]))
    request.mockResolvedValueOnce(Response.json({ webSocketDebuggerUrl: own }))
    await expect(targets()).resolves.toEqual([{ type: 'page', id: 'a' }])
    expect(request.mock.calls.map(([url]) => url)).toEqual([
      'http://127.0.0.1:51312/json/list',
      'http://127.0.0.1:51312/json/version'
    ])
  })

  it('verwirft die Fenster, wenn der Port nach dem Lesen einer anderen Instanz gehört', async () => {
    const { targets, request } = browser()
    request.mockResolvedValueOnce(Response.json([{ type: 'page' }]))
    request.mockResolvedValueOnce(
      Response.json({ webSocketDebuggerUrl: 'ws://127.0.0.1:51312/devtools/browser/fremde' })
    )
    await expect(targets()).rejects.toThrow('DevTools-Port gehört nicht mehr zur gestarteten App')
  })

  it('verwirft die letzte Antwort einer beendeten App und fragt deren Port nicht erneut ab', async () => {
    const { app, targets, request } = browser()
    request.mockResolvedValueOnce(Response.json([{ type: 'page' }]))
    request.mockImplementationOnce(async () => {
      app.exitCode = 0
      return Response.json({ webSocketDebuggerUrl: own })
    })
    await expect(targets()).rejects.toThrow('DevTools-Port gehört nicht mehr zur gestarteten App')
    await expect(targets()).rejects.toThrow('App ist nicht erreichbar')
    expect(request).toHaveBeenCalledTimes(2)
  })

  it('bricht eine hängende Versionsabfrage am Ende der gemeinsamen Startfrist ab', async () => {
    vi.useFakeTimers()
    const { request, page } = browser()
    const aborted = vi.fn()
    request.mockImplementationOnce(() => new Promise((done) => setTimeout(() => done(Response.json([tab])), 24_000)))
    request.mockImplementationOnce(
      (_url, options) =>
        new Promise((_done, broke) => {
          options?.signal?.addEventListener('abort', () => {
            aborted()
            broke(options.signal?.reason)
          })
        })
    )
    const result = expect(page(() => true)).rejects.toThrow('Kein Fenster')
    await vi.advanceTimersByTimeAsync(29_999)
    expect(aborted).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await result
    expect(aborted).toHaveBeenCalledOnce()
  })

  it('schließt einen hängenden WebSocket nach dem Rest der Startfrist', async () => {
    vi.useFakeTimers()
    const { request, page } = browser()
    const close = fakeSocket(false)
    request.mockResolvedValueOnce(Response.json([tab]))
    request.mockImplementationOnce(
      () => new Promise((done) => setTimeout(() => done(Response.json({ webSocketDebuggerUrl: own })), 28_000))
    )
    const result = expect(page(() => true)).rejects.toThrow('DevTools-Frist')
    await vi.advanceTimersByTimeAsync(29_999)
    expect(close).not.toHaveBeenCalled()
    await vi.advanceTimersByTimeAsync(1)
    await result
    expect(close).toHaveBeenCalledOnce()
  })

  it('schließt die Verbindung ohne Seitenzugriff, wenn der Port während des Öffnens wechselt', async () => {
    const { request, page } = browser()
    const close = fakeSocket(true)
    request.mockResolvedValueOnce(Response.json([tab]))
    request.mockResolvedValueOnce(Response.json({ webSocketDebuggerUrl: own }))
    request.mockResolvedValueOnce(Response.json({ webSocketDebuggerUrl: own + '-fremde' }))
    await expect(page(() => true)).rejects.toThrow('DevTools-Port gehört nicht mehr zur gestarteten App')
    expect(close).toHaveBeenCalledOnce()
  })

  it('öffnet keinen WebSocket an einem fremden Port', async () => {
    const { connect } = browser()
    const socket = vi.fn()
    vi.stubGlobal('WebSocket', socket)
    await expect(connect({ ...tab, webSocketDebuggerUrl: 'ws://127.0.0.1:51313/devtools/page/a' })).rejects.toThrow(
      'Fenster gehört nicht'
    )
    expect(socket).not.toHaveBeenCalled()
  })

  it('verwendet die einmal geprüfte offene Verbindung zur selben Seite erneut', async () => {
    const { request, connect } = browser()
    const close = fakeSocket(true)
    request.mockResolvedValueOnce(Response.json({ webSocketDebuggerUrl: own }))
    const view = await connect(tab)
    expect(await connect(tab)).toBe(view)
    expect(request).toHaveBeenCalledOnce()
    expect(close).not.toHaveBeenCalled()
  })

  it('teilt die Restfrist auf einer wiederverwendeten Verbindung zwischen Auslesen und Schließen', async () => {
    vi.useFakeTimers()
    const { connect, send } = await connectedPage()
    const end = Date.now() + 40
    const view = await connect(tab, end)
    const read = expect(view.evaluate('1', end)).rejects.toThrow('DevTools-Frist')
    await vi.advanceTimersByTimeAsync(30)
    const close = expect(view.close(end)).rejects.toThrow('DevTools-Frist')
    await vi.advanceTimersByTimeAsync(10)
    await Promise.all([read, close])
    await expect(connect(tab, end)).rejects.toThrow('DevTools-Frist')
    await expect(view.evaluate('2', end)).rejects.toThrow('DevTools-Frist')
    expect(send).toHaveBeenCalledTimes(2)
    expect(vi.getTimerCount()).toBe(0)
  })

  it('wartet auch bei langer Gesamtfrist höchstens fünf Sekunden auf eine Seite', async () => {
    vi.useFakeTimers()
    const { view } = await connectedPage()
    const result = expect(view.evaluate('1', Date.now() + 30_000)).rejects.toThrow('DevTools-Frist')
    await vi.advanceTimersByTimeAsync(5_000)
    await result
  })

  it('verwirft eine verspätete Bestätigung auch vor dem Auslösen des Zeitgebers', async () => {
    vi.useFakeTimers()
    const { view, send } = await connectedPage()
    send.mockImplementationOnce(function (this: EventTarget) {
      vi.setSystemTime(Date.now() + 101)
      this.dispatchEvent(new Event('close'))
    })
    await expect(view.close(Date.now() + 100)).rejects.toThrow('DevTools-Frist')
    await expect(
      until(
        () => {
          vi.setSystemTime(Date.now() + 101)
          return true
        },
        Boolean,
        100
      )
    ).resolves.toBeUndefined()
  })

  it('akzeptiert das rechtzeitige Schließen auch ohne Antwort der Seite', async () => {
    vi.useFakeTimers()
    const { view, send } = await connectedPage()
    send.mockImplementationOnce(function (this: EventTarget) {
      this.dispatchEvent(new Event('close'))
    })
    await expect(view.close(Date.now() + 100)).resolves.toBeUndefined()
    expect(vi.getTimerCount()).toBe(0)
  })
})
