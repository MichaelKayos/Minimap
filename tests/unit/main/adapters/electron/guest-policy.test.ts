import { EventEmitter } from 'node:events'
import { createConnection } from 'node:net'
import { describe, expect, it, vi } from 'vitest'
import { createSourcePolicy, fileResponse, partitionOf } from '@src/main/adapters/electron/guest-policy'
import { createDenyProxy } from '@src/main/adapters/electron/guest-proxy'
import { childEntry, ROOT_ENTRY } from '@src/shared/brands'
import { GUEST_SCHEME, type GuestSource } from '@src/shared/browser-policy'
import { interactionPartitionOf } from '@src/shared/interactions/guest-package'
import { FRAME_CSP } from '@src/shared/preview-frame'

const owner = { pageId: 7 }
const entry = childEntry(ROOT_ENTRY, 'docs', 'kunden.html')!
const file = { kind: 'file', root: 'C:/projekt', entry } as const
const dev: GuestSource = { kind: 'url', origin: 'http://127.0.0.1:5173', route: '/kunden' }
const html = new TextEncoder().encode('<h1>Kunden</h1>')
const files = { readBytes: vi.fn(async () => ({ data: html, size: html.length })) }

/** Eine Session, nachgebaut: Handler und Ereignisse zum Auslösen. */
function fakeSession() {
  const events = new EventEmitter()
  const handlers: Record<string, (...args: never[]) => unknown> = {}
  const keep =
    (name: string) =>
    (handler: (...args: never[]) => unknown): void =>
      void (handlers[name] = handler)
  return {
    handlers,
    events,
    session: {
      setPermissionRequestHandler: keep('request'),
      setPermissionCheckHandler: keep('check'),
      setDevicePermissionHandler: keep('device'),
      setDisplayMediaRequestHandler: keep('display'),
      on: (event: string, listener: (...args: unknown[]) => void) => events.on(event, listener),
      webRequest: {
        onBeforeRequest: keep('request-filter'),
        onCompleted: keep('completed'),
        onErrorOccurred: keep('error')
      },
      protocol: {
        handle: vi.fn((scheme: string, handler: (...args: never[]) => unknown) => keep(scheme)(handler)),
        isProtocolHandled: (scheme: string) => scheme in handlers,
        unhandle: vi.fn()
      },
      setProxy: vi.fn(async (_config: object) => undefined)
    }
  }
}

describe('Partition und Adresse (S9)', () => {
  it('gibt jeder Quelle je Fenster eine flüchtige Partition; eine andere Wurzel ist eine andere Quelle', () => {
    expect(partitionOf(owner, dev)).toBe('studio:7:http://127.0.0.1:5173')
    expect(partitionOf(owner, file)).toBe('studio:7:file:C:/projekt|docs/kunden.html')
    expect(partitionOf(owner, { ...file, root: 'C:/wt' })).not.toBe(partitionOf(owner, file))
    expect(partitionOf(owner, dev)).not.toMatch(/^persist:/)
  })

  it('trennt die Partitionen des Studios von denen der Interaktionsseiten (Q31)', () => {
    const page = { ...file, isolation: 'int-1' }
    expect(partitionOf(owner, page)).toMatch(/^studio:/)
    expect(partitionOf(owner, page)).not.toBe(interactionPartitionOf('int-1'))
  })
})

describe('Quellpolicy an der Gast-Session (Spike 04)', () => {
  async function prepared(address: GuestSource, port: number | null = 47_000) {
    const fake = fakeSession()
    const policy = createSourcePolicy({ files, proxy: { port: async () => port ?? undefined } })
    const result = await policy.prepareSession(fake.session as never, address)
    return { ...fake, policy, result }
  }

  it('beobachtet nur erlaubte Anfragen des freigegebenen Gastes und behält den einzigen Filter', async () => {
    const { policy, handlers, session } = await prepared(dev)
    const filter = handlers['request-filter']!
    const receive = vi.fn()
    const begin = (id: number, url: string, webContentsId = 12) => {
      const decide = vi.fn()
      filter({ id, url, webContentsId } as never, decide as never)
      return decide.mock.calls[0]?.[0]
    }
    const origin = 'http://127.0.0.1:5173'
    const url = origin + '/app.js?token=private#fragment'
    expect(begin(1, url)).toEqual({ cancel: false })
    const subscription = policy.network?.(session as never, 12, origin, receive)
    expect(handlers['request-filter']).toBe(filter)
    expect(policy.network?.(session as never, 12, origin, receive)).toBeUndefined()
    const finish = handlers['completed']!
    const success = {
      url,
      method: 'GET',
      statusCode: 200,
      webContentsId: 12,
      responseHeaders: { secret: 'hidden' },
      referrer: 'private'
    }
    finish({ ...success, id: 1 } as never)
    begin(2, url, 13)
    finish({ ...success, id: 2 } as never)
    expect(begin(3, 'https://other.invalid/app.js')).toEqual({ cancel: true })
    finish({ ...success, id: 3 } as never)
    expect(receive).not.toHaveBeenCalled()
    begin(4, url)
    finish({ ...success, id: 4 } as never)
    begin(5, url)
    handlers['error']!({ ...success, id: 5, error: 'private', method: 'POST', uploadData: ['secret'] } as never)
    expect(receive.mock.calls).toEqual([
      [{ method: 'GET', path: '/app.js', status: 200 }],
      [{ method: 'POST', path: '/app.js', status: 'failed' }]
    ])
    begin(6, url)
    subscription?.dispose()
    expect(handlers['completed']).toBeNull()
    expect(handlers['error']).toBeNull()
    finish({ ...success, id: 6 } as never)
    expect(handlers['request-filter']).toBe(filter)
    expect(receive).toHaveBeenCalledTimes(2)
  })

  it('verwirft fremde oder nicht darstellbare Pfade, Anmeldedaten und überzählige offene Anfragen', async () => {
    const { policy, handlers, session } = await prepared(dev)
    const origin = 'http://127.0.0.1:5173'
    const receive = vi.fn()
    const filter = handlers['request-filter']!
    expect(policy.network?.(session as never, 1, 'https://other.invalid', receive)).toBeUndefined()
    const sub = policy.network?.(session as never, 1, origin, receive)
    const start = (id: number) => filter({ id, url: origin + '/test', webContentsId: 1 } as never, vi.fn() as never)
    const done = (id: number, url: string, method = 'GET') =>
      handlers['completed']!({ id, url, method, webContentsId: 1, statusCode: 403 } as never)
    for (let i = 1; i <= 129; i++) start(i)
    done(1, origin + '/test')
    done(2, origin + '/a', 'PRIVATE')
    done(3, origin + '/secret-key')
    done(4, 'http://user:password@127.0.0.1:5173/private')
    done(5, 'invalid')
    done(6, 'http://127.0.0.1:9999/private')
    done(7, origin + '/to%6ben/private')
    done(8, origin + '/api/foo')
    expect(receive).toHaveBeenCalledExactlyOnceWith({ method: 'GET', path: '/api/foo', status: 403 })
    sub?.dispose()
  })

  it('lehnt jedes Recht, Gerät, jede Bildschirmaufnahme, Geräteauswahl und jeden Download ab', async () => {
    const { handlers, events } = await prepared(dev)
    const grant = vi.fn()
    ;(handlers['request'] as (c: unknown, p: string, g: (v: boolean) => void) => void)({}, 'media', grant)
    expect(grant).toHaveBeenCalledWith(false)
    expect((handlers['check'] as () => boolean)()).toBe(false)
    expect((handlers['device'] as () => boolean)()).toBe(false)
    const display = vi.fn()
    ;(handlers['display'] as (r: unknown, cb: (s: null) => void) => void)({}, display)
    expect(display).toHaveBeenCalledWith(null)
    for (const name of ['select-hid-device', 'select-serial-port', 'select-usb-device', 'will-download']) {
      const event = { preventDefault: vi.fn() }
      const choose = vi.fn()
      events.emit(name, event, {}, name === 'select-serial-port' ? {} : choose, choose)
      expect(event.preventDefault, name).toHaveBeenCalledOnce()
      if (name !== 'will-download') expect(choose, name).toHaveBeenCalledOnce()
      if (name !== 'will-download') expect(choose.mock.calls[0]?.[0] ?? '', name).toBe('')
    }
  })

  it('bricht jede Anfrage ab, die die Policy nicht erlaubt (alle Schemata)', async () => {
    const { handlers } = await prepared(dev)
    const decide = (url: string) => {
      const callback = vi.fn()
      ;(handlers['request-filter'] as (d: { url: string }, cb: (r: object) => void) => void)({ url }, callback)
      return callback.mock.calls[0]?.[0]
    }
    expect(decide('http://127.0.0.1:5173/app.js')).toEqual({ cancel: false })
    expect(decide('ws://127.0.0.1:5173/hmr')).toEqual({ cancel: false })
    expect(decide('http://127.0.0.1:47401/t/fetch')).toEqual({ cancel: true })
    expect(decide('https://example.com/')).toEqual({ cancel: true })
  })

  it('schickt alles über den Proxy; nur die Dev-Herkunft geht direkt', async () => {
    const { session, result } = await prepared(dev, 47_123)
    expect(result).toBeUndefined()
    expect(session.setProxy).toHaveBeenCalledWith({
      mode: 'fixed_servers',
      proxyRules: 'http://127.0.0.1:47123',
      proxyBypassRules: '<-loopback>;127.0.0.1:5173'
    })
    const project = await prepared(file)
    expect(project.session.setProxy).toHaveBeenCalledWith(expect.objectContaining({ proxyBypassRules: '<-loopback>' }))
  })

  it('ohne Proxy oder wenn setProxy scheitert: abgewiesen, der Gast lädt nicht', async () => {
    expect((await prepared(dev, null)).result).toEqual({ reason: 'capability-unavailable' })
    const fake = fakeSession()
    fake.session.setProxy.mockRejectedValueOnce(new Error('kaputt'))
    const policy = createSourcePolicy({ files, proxy: { port: async () => 1 } })
    expect(await policy.prepareSession(fake.session as never, dev)).toEqual({ reason: 'capability-unavailable' })
  })

  it('meldet das Schema nur für Projekt-HTML an, nicht für eine Dev-URL', async () => {
    expect((await prepared(dev)).session.protocol.handle).not.toHaveBeenCalled()
    expect((await prepared(file)).session.protocol.handle).toHaveBeenCalledWith(GUEST_SCHEME, expect.any(Function))
  })
})

describe('Schema für Projekt-HTML: genau eine Datei', () => {
  it('liefert die Datei mit der CSP aus ADR 0018, frisch und ohne Cache', async () => {
    const response = await fileResponse(files, file, `${GUEST_SCHEME}://page/kunden.html#oben`)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-security-policy')).toBe(FRAME_CSP)
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.text()).toBe('<h1>Kunden</h1>')
    expect(files.readBytes).toHaveBeenCalledWith('C:/projekt', entry, expect.any(Number))
  })

  it('beantwortet jede andere Adresse mit 404, ohne zu lesen; eine fehlende Datei auch', async () => {
    files.readBytes.mockClear()
    for (const url of ['secret.txt', '../secret.txt', 'kunden.html?x=1', 'andere.html'])
      expect((await fileResponse(files, file, `${GUEST_SCHEME}://page/${url}`)).status, url).toBe(404)
    expect(files.readBytes).not.toHaveBeenCalled()
    files.readBytes.mockResolvedValueOnce({ reason: 'missing' } as never)
    expect((await fileResponse(files, file, `${GUEST_SCHEME}://page/kunden.html`)).status).toBe(404)
  })
})

describe('Am Gast (S16)', () => {
  function fakeContents() {
    const events = new EventEmitter()
    const cdp = Object.assign(new EventEmitter(), { sendCommand: vi.fn(async (_m: string, _p?: object) => ({})) })
    return {
      events,
      cdp,
      contents: {
        setWebRTCIPHandlingPolicy: vi.fn(),
        setWindowOpenHandler: vi.fn(),
        on: (event: string, listener: (...args: unknown[]) => void) => events.on(event, listener),
        debugger: cdp
      }
    }
  }
  const policy = createSourcePolicy({ files, proxy: { port: async () => 1 } })

  it('WebRTC nur über den Proxy, keine Pop-ups, Navigation und Redirects nach der Policy', () => {
    const { contents, events } = fakeContents()
    const blocked = vi.fn()
    policy.prepareGuest(contents as never, dev, blocked)
    expect(contents.setWebRTCIPHandlingPolicy).toHaveBeenCalledWith('disable_non_proxied_udp')
    const open = contents.setWindowOpenHandler.mock.calls[0]![0] as () => object
    expect(open()).toEqual({ action: 'deny' })
    for (const name of ['will-navigate', 'will-frame-navigate', 'will-redirect']) {
      const inside = { url: 'http://127.0.0.1:5173/b', isMainFrame: true, preventDefault: vi.fn() }
      const outside = { url: 'mailto:niemand@example.invalid', isMainFrame: true, preventDefault: vi.fn() }
      const subframe = { url: 'https://example.com/', isMainFrame: false, preventDefault: vi.fn() }
      events.emit(name, inside)
      events.emit(name, outside)
      events.emit(name, subframe)
      expect(inside.preventDefault, name).not.toHaveBeenCalled()
      expect(outside.preventDefault, name).toHaveBeenCalledOnce()
      expect(subframe.preventDefault, name).toHaveBeenCalledOnce()
    }
    // Nur der angehaltene Hauptrahmen beendet die laufende Navigation als blocked-origin.
    expect(blocked).toHaveBeenCalledTimes(3)
  })

  it('fängt Dateiauswahl und JS-Dialoge über CDP ab; hört nach erneutem Anhängen nur einmal', async () => {
    const { contents, cdp } = fakeContents()
    await policy.debuggerAttached(contents as never)
    await policy.debuggerAttached(contents as never)
    expect(cdp.sendCommand.mock.calls.slice(0, 2)).toEqual([
      ['Page.enable'],
      ['Page.setInterceptFileChooserDialog', { enabled: true }]
    ])
    cdp.sendCommand.mockClear()
    cdp.emit('message', {}, 'Page.javascriptDialogOpening', { type: 'alert' })
    cdp.emit('message', {}, 'Page.javascriptDialogOpening', { type: 'beforeunload' })
    expect(cdp.sendCommand.mock.calls).toEqual([
      ['Page.handleJavaScriptDialog', { accept: false }],
      ['Page.handleJavaScriptDialog', { accept: true }]
    ])
  })

  it('übersteht einen gelösten Debugger beim Setzen der Regeln', async () => {
    const { contents, cdp } = fakeContents()
    cdp.sendCommand.mockRejectedValueOnce(new Error('not attached'))
    await expect(policy.debuggerAttached(contents as never)).resolves.toBeUndefined()
  })
})

describe('Abweisender Proxy', () => {
  it('weist jede Verbindung mit 403 ab und startet nur einmal', async () => {
    const proxy = createDenyProxy()
    const port = await proxy.port()
    expect(port).toBeGreaterThan(0)
    expect(await proxy.port()).toBe(port)
    const answer = await new Promise<string>((resolve, reject) => {
      const socket = createConnection(port!, '127.0.0.1', () =>
        socket.write('CONNECT 127.0.0.1:47401 HTTP/1.1\r\nHost: 127.0.0.1:47401\r\n\r\n')
      )
      let text = ''
      socket.on('data', (chunk) => (text += chunk.toString()))
      socket.on('end', () => resolve(text))
      socket.on('error', reject)
    })
    expect(answer).toMatch(/^HTTP\/1\.1 403/)
  })
})
