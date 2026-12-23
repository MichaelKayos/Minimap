import { EventEmitter } from 'node:events'
import { describe, expect, it, vi } from 'vitest'
import { createInteractionPolicy, packageResponse } from '@src/main/adapters/electron/interaction-policy'
import { childEntry, ROOT_ENTRY } from '@src/shared/brands'
import { BRIDGE_BINDING, withGuestSdk } from '@src/shared/interactions/guest-bridge'
import { PACKAGE_CSP } from '@src/shared/interactions/guest-package'

const owner = { pageId: 3 }
const index = childEntry(ROOT_ENTRY, 'index.html')!
const page = { kind: 'file', root: 'C:/pakete/p1', entry: index, isolation: 'int-1' } as const
const ENTRY_URL = 'minimap-interaction://package/index.html'
const css = new TextEncoder().encode('main { color: red }')

function fakeFiles(result: object = css) {
  return { read: vi.fn(async () => result as never) }
}

/** Eine Session, nachgebaut: Handler zum Auslösen, Nachlesen einstellbar. */
function fakeSession(port = 47_000) {
  const handlers: Record<string, (...args: never[]) => unknown> = {}
  const keep =
    (name: string) =>
    (handler: (...args: never[]) => unknown): void =>
      void (handlers[name] = handler)
  const handled = new Set<string>()
  const session = {
    setPermissionRequestHandler: keep('request'),
    setPermissionCheckHandler: keep('check'),
    setDevicePermissionHandler: keep('device'),
    setDisplayMediaRequestHandler: keep('display'),
    on: vi.fn(),
    webRequest: { onBeforeRequest: keep('request-filter') },
    protocol: {
      handle: vi.fn((scheme: string, handler: (...args: never[]) => unknown) => {
        // Wie Electron: Ein Schema ein zweites Mal anzumelden wirft.
        if (handled.has(scheme)) throw new Error(`${scheme} ist schon angemeldet`)
        handled.add(scheme)
        keep(scheme)(handler)
      }),
      unhandle: vi.fn((scheme: string) => void handled.delete(scheme)),
      isProtocolHandled: (scheme: string) => handled.has(scheme)
    },
    setProxy: vi.fn(async (_config: object) => undefined),
    clearCache: vi.fn(async () => undefined),
    isPersistent: vi.fn(() => false),
    getPreloadScripts: vi.fn((): unknown[] => []),
    resolveProxy: vi.fn(async (_url: string) => `PROXY 127.0.0.1:${port}`)
  }
  return { session, handlers }
}

/** Ein Gast, nachgebaut: Ereignisse, WebRTC-Regel und Debugger mit Befehlen. */
function fakeContents(session: object, id = 21) {
  const contents = Object.assign(new EventEmitter(), {
    id,
    session,
    rtc: 'default',
    setWebRTCIPHandlingPolicy: vi.fn((policy: string) => void (contents.rtc = policy)),
    getWebRTCIPHandlingPolicy: () => contents.rtc,
    setWindowOpenHandler: vi.fn(),
    isDestroyed: () => false,
    close: vi.fn(),
    debugger: Object.assign(new EventEmitter(), {
      sendCommand: vi.fn(async (method: string): Promise<object> =>
        method === 'Page.getFrameTree' ? { frameTree: { frame: { id: 'haupt' } } } : {}
      )
    })
  })
  return contents
}

function setup(port: number | null = 47_000) {
  const files = fakeFiles()
  const proposals = vi.fn()
  const policy = createInteractionPolicy({ files, proxy: { port: async () => port ?? undefined }, proposals })
  const fake = fakeSession(port ?? 0)
  return { policy, files, proposals, ...fake }
}

/** Eine Anfrage am Filter der Session: ob sie abgewiesen wird. */
function cancels(handlers: Record<string, (...args: never[]) => unknown>, url: string, webContentsId?: number) {
  const decide = vi.fn()
  handlers['request-filter']!({ url, webContentsId } as never, decide as never)
  const [decision] = decide.mock.calls[0] as [{ cancel: boolean }]
  return decision.cancel
}

/** Bereitet Session und Gast vor wie der Browser-Host: Der Gast hängt den Debugger schon beim Anlegen an. */
async function opened() {
  const parts = setup()
  expect(await parts.policy.prepareSession(parts.session as never, page)).toBeUndefined()
  const contents = fakeContents(parts.session)
  const blocked = vi.fn()
  await parts.policy.debuggerAttached(contents as never)
  parts.policy.prepareGuest(contents as never, page, blocked)
  expect(await parts.policy.checkGuest?.(contents as never)).toBeUndefined()
  return { ...parts, contents, blocked }
}

describe('Partition und Adresse der Interaktionsseite (Q31)', () => {
  it('gibt jeder offenen Instanz eine eigene Partition und lädt nur eine HTML-Datei des Pakets mit Instanz', () => {
    const { policy } = setup()
    expect(policy.partitionOf(owner, page)).toBe('interaction:p1')
    expect(policy.partitionOf(owner, page)).toBe('interaction:p1')
    expect(policy.partitionOf(owner, { ...page, isolation: 'int-2' })).toBe('interaction:p2')
    expect(policy.urlOf(owner, page)).toBe(ENTRY_URL)
    expect(policy.urlOf(owner, { ...page, isolation: undefined })).toEqual({ reason: 'invalid-address' })
    expect(policy.urlOf(owner, { kind: 'url', origin: 'http://127.0.0.1:1', route: '/', isolation: 'x' })).toEqual({
      reason: 'invalid-address'
    })
    expect(policy.network).toBeUndefined()
  })
})

describe('Partitionen wiederverwendet, nie gleichzeitig', () => {
  it('eine freigegebene Partition bekommt die nächste Instanz erst geleert, mit ihrer eigenen Wurzel', async () => {
    const { policy, session, files, handlers } = setup()
    expect(policy.partitionOf(owner, page)).toBe('interaction:p1')
    await policy.prepareSession(session as never, page)
    await policy.released?.('interaction:p1')
    expect(session.clearCache).toHaveBeenCalledOnce()
    const next = { ...page, root: 'C:/pakete/p2', isolation: 'int-2' }
    expect(policy.partitionOf(owner, next)).toBe('interaction:p1')
    // Der Host bereitet die Partition nicht noch einmal vor: Das Schema liefert jetzt aus der neuen Wurzel.
    const contents = fakeContents(session)
    policy.prepareGuest(contents as never, next, vi.fn())
    expect(await policy.checkGuest?.(contents as never)).toBeUndefined()
    await (handlers['minimap-interaction'] as (request: { url: string }) => Promise<Response>)({ url: ENTRY_URL })
    expect(files.read).toHaveBeenLastCalledWith('C:/pakete/p2', 'index.html', 4 * 1024 * 1024)
  })

  it('vergibt eine Partition nicht neu, deren Cache nicht leer wurde', async () => {
    const { policy, session } = setup()
    policy.partitionOf(owner, page)
    await policy.prepareSession(session as never, page)
    session.clearCache.mockRejectedValueOnce(new Error('belegt'))
    await policy.released?.('interaction:p1')
    expect(policy.partitionOf(owner, { ...page, isolation: 'int-2' })).toBe('interaction:p2')
  })

  it('bereitet eine Session nach einem Fehlschlag noch einmal vor, obwohl das Schema schon angemeldet ist', async () => {
    const { policy, session } = setup()
    session.setProxy.mockRejectedValueOnce(new Error('Proxy weg'))
    expect(await policy.prepareSession(session as never, page)).toEqual({ reason: 'capability-unavailable' })
    expect(await policy.prepareSession(session as never, page)).toBeUndefined()
  })

  it('eine alte Instanz nach der Freigabe bekommt keine Partition ihrer Nachfolgerin', async () => {
    const { policy, session } = setup()
    policy.partitionOf(owner, page)
    await policy.prepareSession(session as never, page)
    await policy.released?.('interaction:p1')
    policy.partitionOf(owner, { ...page, isolation: 'int-2' })
    expect(policy.partitionOf(owner, page)).toBe('interaction:p2')
  })
})

describe('Session der Instanz: abgeschottet oder gar nicht', () => {
  it('lehnt Rechte ab, setzt Schema und Proxy ohne Ausnahme für Loopback und liest beides nach', async () => {
    const { policy, session, handlers } = setup()
    expect(await policy.prepareSession(session as never, page)).toBeUndefined()
    expect(session.protocol.handle).toHaveBeenCalledWith('minimap-interaction', expect.any(Function))
    expect(session.setProxy).toHaveBeenCalledWith({
      mode: 'fixed_servers',
      proxyRules: 'http://127.0.0.1:47000',
      proxyBypassRules: '<-loopback>'
    })
    expect(session.resolveProxy).toHaveBeenCalledWith('http://127.0.0.1/')
    const grant = vi.fn()
    handlers['request']!(...([{}, 'media', grant] as never[]))
    expect(grant).toHaveBeenCalledWith(false)
    expect(handlers['check']!()).toBe(false)
  })

  it.each([
    ['ohne Proxy', (fake: ReturnType<typeof setup>) => Object.assign(fake, { policy: setup(null).policy })],
    [
      'Proxy setzen scheitert',
      (fake: ReturnType<typeof setup>) => fake.session.setProxy.mockRejectedValue(new Error())
    ],
    [
      'Proxy nachgelesen direkt',
      (fake: ReturnType<typeof setup>) => fake.session.resolveProxy.mockResolvedValue('DIRECT')
    ],
    ['Partition dauerhaft', (fake: ReturnType<typeof setup>) => fake.session.isPersistent.mockReturnValue(true)],
    [
      'Preload an der Session',
      (fake: ReturnType<typeof setup>) => fake.session.getPreloadScripts.mockReturnValue([{}])
    ],
    [
      'Schema schon vergeben',
      (fake: ReturnType<typeof setup>) =>
        fake.session.protocol.handle.mockImplementation(() => {
          throw new Error('already handled')
        })
    ],
    [
      'Schema nachgelesen fehlt',
      (fake: ReturnType<typeof setup>) => Object.assign(fake.session.protocol, { isProtocolHandled: () => false })
    ]
  ])('verweigert die Ausführung: %s', async (_name, breakIt) => {
    const fake = setup()
    breakIt(fake)
    expect(await fake.policy.prepareSession(fake.session as never, page)).toEqual({ reason: 'capability-unavailable' })
    // Ein Gast dieser Instanz gilt dann nie als abgeschottet.
    const contents = fakeContents(fake.session)
    fake.policy.prepareGuest(contents as never, page, vi.fn())
    expect(await fake.policy.checkGuest?.(contents as never)).toEqual({ reason: 'capability-unavailable' })
  })

  it('weist jede Anfrage eines Gastes ab, dessen Haken nicht alle stehen', async () => {
    const { policy, session, handlers } = setup()
    await policy.prepareSession(session as never, page)
    const contents = fakeContents(session)
    expect(cancels(handlers, ENTRY_URL, contents.id)).toBe(true)
    policy.prepareGuest(contents as never, page, vi.fn())
    expect(cancels(handlers, ENTRY_URL, contents.id)).toBe(false)
    contents.emit('destroyed')
    expect(cancels(handlers, ENTRY_URL, contents.id)).toBe(true)
    const broken = fakeContents(session, 22)
    broken.setWindowOpenHandler.mockImplementation(() => {
      throw new Error('zerstört')
    })
    policy.prepareGuest(broken as never, page, vi.fn())
    expect(cancels(handlers, ENTRY_URL, broken.id)).toBe(true)
  })

  it('beendet den Gast, wenn Dateiauswahl oder Brücke am Debugger scheitern', async () => {
    const { policy, session } = setup()
    await policy.prepareSession(session as never, page)
    const contents = fakeContents(session)
    contents.debugger.sendCommand.mockImplementation(async (method: string) => {
      if (method === 'Runtime.addBinding') throw new Error('gelöst')
      return method === 'Page.getFrameTree' ? { frameTree: { frame: { id: 'haupt' } } } : {}
    })
    await policy.debuggerAttached(contents as never)
    expect(contents.close).toHaveBeenCalledOnce()
  })

  it('meldet Vorschläge mit der Instanz, erst wenn die Haken des Gastes stehen', async () => {
    const { policy, session, proposals } = setup()
    await policy.prepareSession(session as never, page)
    const contents = fakeContents(session)
    await policy.debuggerAttached(contents as never)
    const cdp = (method: string, params: object) => contents.debugger.emit('message', {}, method, params)
    cdp('Runtime.executionContextCreated', { context: { id: 1, auxData: { isDefault: true, frameId: 'haupt' } } })
    const select = () =>
      cdp('Runtime.bindingCalled', {
        name: BRIDGE_BINDING,
        executionContextId: 1,
        payload: JSON.stringify({ v: 1, kind: 'selection', selection: { questionId: 'q', optionIds: ['a'] } })
      })
    select()
    expect(proposals).not.toHaveBeenCalled()
    policy.prepareGuest(contents as never, page, vi.fn())
    select()
    expect(proposals).toHaveBeenCalledExactlyOnceWith('int-1', { kind: 'selection', questionId: 'q', optionIds: ['a'] })
    expect(contents.close).not.toHaveBeenCalled()
  })
})

describe('Anfragen und Navigation des Gastes', () => {
  it('lässt nur das eigene Paket, data:, blob: und about:blank durch; ohne Gast nichts', async () => {
    const { handlers, contents } = await opened()
    for (const url of [ENTRY_URL, 'minimap-interaction://package/app.js', 'data:,x', 'about:blank'])
      expect(cancels(handlers, url, contents.id), url).toBe(false)
    for (const url of [
      'http://127.0.0.1:9/',
      'ws://localhost:9/',
      'file:///C:/Windows/win.ini',
      'minimap-studio://page/index.html'
    ])
      expect(cancels(handlers, url, contents.id), url).toBe(true)
    expect(cancels(handlers, ENTRY_URL)).toBe(true)
    expect(cancels(handlers, ENTRY_URL, 99)).toBe(true)
  })

  it('hält jede Navigation weg vom Dokument an, auch in Unterrahmen; Pop-ups und webview abgelehnt', async () => {
    const { contents, blocked } = await opened()
    const navigate = (event: string, url: string, isMainFrame = true) => {
      const preventDefault = vi.fn()
      contents.emit(event, { url, isMainFrame, preventDefault })
      return preventDefault.mock.calls.length > 0
    }
    expect(navigate('will-navigate', ENTRY_URL + '#teil')).toBe(false)
    expect(navigate('will-navigate', 'minimap-interaction://package/zweite.html')).toBe(true)
    expect(navigate('will-redirect', 'http://127.0.0.1:9/')).toBe(true)
    expect(blocked).toHaveBeenCalledTimes(2)
    expect(navigate('will-frame-navigate', ENTRY_URL, false)).toBe(true)
    expect(blocked).toHaveBeenCalledTimes(2)
    const handler = contents.setWindowOpenHandler.mock.calls[0]![0] as () => unknown
    expect(handler()).toEqual({ action: 'deny' })
    const webview = vi.fn()
    contents.emit('will-attach-webview', { preventDefault: webview })
    expect(webview).toHaveBeenCalled()
    expect(contents.rtc).toBe('disable_non_proxied_udp')
  })

  it('prüft den Gast vor dem Laden: fremde Session oder fehlende WebRTC-Regel verweigern', async () => {
    const { policy, session } = setup()
    await policy.prepareSession(session as never, page)
    const foreign = fakeContents(fakeSession().session)
    policy.prepareGuest(foreign as never, page, vi.fn())
    expect(await policy.checkGuest?.(foreign as never)).toEqual({ reason: 'capability-unavailable' })
    const loose = fakeContents(session)
    policy.prepareGuest(loose as never, page, vi.fn())
    loose.rtc = 'default'
    expect(await policy.checkGuest?.(loose as never)).toEqual({ reason: 'capability-unavailable' })
    const broken = fakeContents(session)
    broken.setWindowOpenHandler.mockImplementation(() => {
      throw new Error('zerstört')
    })
    policy.prepareGuest(broken as never, page, vi.fn())
    expect(await policy.checkGuest?.(broken as never)).toEqual({ reason: 'capability-unavailable' })
    expect(await policy.checkGuest?.(fakeContents(session, 77) as never)).toEqual({
      reason: 'capability-unavailable'
    })
  })

  it('verweigert eine andere Paketwurzel unter einer schon vorbereiteten Instanz', async () => {
    const { policy, session } = setup()
    await policy.prepareSession(session as never, page)
    const moved = { ...page, root: 'C:/pakete/p2' }
    // Der Host bereitet eine Partition nur einmal vor; das Schema liefert weiter aus der ersten Wurzel.
    const contents = fakeContents(session)
    policy.prepareGuest(contents as never, moved, vi.fn())
    expect(await policy.checkGuest?.(contents as never)).toEqual({ reason: 'capability-unavailable' })
  })

  it('setzt am Debugger Dateiauswahl, Dialoge und Bindung', async () => {
    const { contents } = await opened()
    const methods = contents.debugger.sendCommand.mock.calls.map(([method]) => method)
    expect(methods).toEqual(
      expect.arrayContaining(['Page.setInterceptFileChooserDialog', 'Runtime.addBinding', 'Runtime.enable'])
    )
    expect(contents.debugger.sendCommand).toHaveBeenCalledWith('Runtime.addBinding', { name: BRIDGE_BINDING })
  })
})

describe('Dateien des Pakets über das eigene Schema', () => {
  const url = 'minimap-interaction://package/stil.css'

  it('liefert eine Datei mit ihrem Typ und der CSP, frisch und ohne Raten des Typs', async () => {
    const files = fakeFiles()
    const response = await packageResponse(files, 'C:/pakete/p1', url)
    expect(response.status).toBe(200)
    expect(response.headers.get('content-type')).toBe('text/css; charset=utf-8')
    expect(response.headers.get('content-security-policy')).toBe(PACKAGE_CSP)
    expect(response.headers.get('x-content-type-options')).toBe('nosniff')
    expect(await response.text()).toBe('main { color: red }')
    expect(files.read).toHaveBeenCalledWith('C:/pakete/p1', 'stil.css', 4 * 1024 * 1024)
  })

  it('setzt das SDK als erstes Skript in eine HTML-Datei, nach dem Doctype', async () => {
    const page = new TextEncoder().encode('<!doctype html><title>Ä</title><script>seite()</script>')
    const files = fakeFiles(page)
    const response = await packageResponse(files, 'C:/pakete/p1', 'minimap-interaction://package/index.html')
    const text = await response.text()
    expect(text).toBe(`<!doctype html>${withGuestSdk('')}<title>Ä</title><script>seite()</script>`)
    expect(text.indexOf('minimap')).toBeLessThan(text.indexOf('seite()'))
  })

  it('gibt dem SDK den Checkpoint des Gastes mit (Ticket 09)', async () => {
    const files = fakeFiles(new TextEncoder().encode('<!doctype html><p>x</p>'))
    const restored = { step: 'details', values: { name: 'Ada' } }
    const html = 'minimap-interaction://package/index.html'
    const text = await (await packageResponse(files, 'C:/pakete/p1', html, restored)).text()
    expect(text).toBe(`<!doctype html>${withGuestSdk('', restored)}<p>x</p>`)
    expect(text).toContain('"step":"details"')
  })

  it('gibt dem SDK die Antworten der freigegebenen Netzaufrufe der Instanz mit und vergisst sie mit ihr (Ticket 35)', async () => {
    const files = fakeFiles(new TextEncoder().encode('<!doctype html><p>x</p>'))
    const answer = { ok: true, status: 200, format: 'json', body: '{"a":1}', stale: false } as const
    const network = { of: vi.fn(() => ({ stand: answer })), released: vi.fn() }
    const policy = createInteractionPolicy({ files, proxy: { port: async () => 47_000 }, proposals: vi.fn(), network })
    const { session, handlers } = fakeSession()
    policy.partitionOf(owner, page)
    await policy.prepareSession(session as never, page)
    const serve = handlers['minimap-interaction'] as (request: { url: string }) => Promise<Response>
    const text = await (await serve({ url: ENTRY_URL })).text()
    expect(network.of).toHaveBeenCalledWith('int-1')
    expect(text).toBe(`<!doctype html>${withGuestSdk('', undefined, { stand: answer })}<p>x</p>`)
    await policy.released?.('interaction:p1')
    expect(network.released).toHaveBeenCalledWith('int-1')
  })

  it('gibt dem SDK die freigegebenen Projektinhalte der Instanz mit, sonst keine (Ticket 19)', async () => {
    const files = fakeFiles(new TextEncoder().encode('<!doctype html><p>x</p>'))
    const ticket = { kind: 'ticket', path: '.scratch/a/issues/19-a.md', text: '# 19' } as const
    const copies = {
      of: () => undefined,
      shared: vi.fn((instance: string) => (instance === 'int-1' ? { ticket } : undefined)),
      read: vi.fn(),
      released: vi.fn()
    }
    const policy = createInteractionPolicy({ files, proxy: { port: async () => 47_000 }, proposals: vi.fn(), copies })
    const { session, handlers } = fakeSession()
    policy.partitionOf(owner, page)
    await policy.prepareSession(session as never, page)
    const serve = handlers['minimap-interaction'] as (request: { url: string }) => Promise<Response>
    const text = await (await serve({ url: ENTRY_URL })).text()
    expect(copies.shared).toHaveBeenCalledWith('int-1')
    expect(text).toBe(`<!doctype html>${withGuestSdk('', undefined, undefined, { ticket })}<p>x</p>`)
    const plain = await packageResponse(files, 'C:/pakete/p1', 'minimap-interaction://package/index.html')
    expect(await plain.text()).not.toContain('19-a.md')
  })

  it.each([
    ['zu groß', fakeFiles({ reason: 'too-large' })],
    ['fehlt, ein Verweis, ein harter Link oder ein Ordner', fakeFiles({ reason: 'missing' })]
  ])('antwortet 404: %s', async (_name, files) => {
    expect((await packageResponse(files, 'C:/pakete/p1', url)).status).toBe(404)
  })

  it('liest für fremde Adressen nichts von der Platte', async () => {
    const files = fakeFiles()
    for (const other of ['minimap-interaction://package/..%2fgeheim.js', 'minimap-interaction://anderer/a.js'])
      expect((await packageResponse(files, 'C:/pakete/p1', other)).status).toBe(404)
    expect(files.read).not.toHaveBeenCalled()
  })
})
