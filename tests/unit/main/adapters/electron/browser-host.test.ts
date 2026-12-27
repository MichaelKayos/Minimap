import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { boxOf, dev, electron, owner, setup as setupWith, shown } from './guest-electron-fake'

vi.mock('electron', async () => (await import('./guest-electron-fake')).electronModule)

const { electronBrowserHost } = await import('@src/main/adapters/electron/browser-host')
const setup = () => setupWith(electronBrowserHost)

beforeEach(() => {
  electron.views.length = 0
  electron.boxes.length = 0
  electron.sessions.clear()
})
afterEach(() => void vi.useRealTimers())

describe('View-Adapter: Öffnen und Partition (S9, S16)', () => {
  it('ermöglicht die Netzwerkbeobachtung ausschließlich im isolierten Prüftab', async () => {
    const { open, host, policy, view } = setup()
    const network = vi.fn()
    Object.assign(policy, { network })
    const receive = vi.fn()
    await open()
    host.network?.('t1', receive)
    expect(network).not.toHaveBeenCalled()
    const address = { ...dev, isolation: 'check' }
    await open('check', address)
    host.network?.('check', receive)
    expect(network).toHaveBeenCalledExactlyOnceWith(
      view().options.webPreferences['session'],
      view().webContents.id,
      dev.origin,
      receive
    )
    await host.closeScope(owner)
  })
  it('beschränkt die Konsolenausgabe auf den aktuellen Gast und die zulässige Länge', async () => {
    const line = vi.fn()
    const { open, view, host } = setupWith(electronBrowserHost, line)
    await open()
    const first = view().webContents
    first.emit('console-message', { level: 'warning', message: 'a'.repeat(2200) })
    expect(line).toHaveBeenCalledWith('t1', 'warning · ' + 'a'.repeat(2000))
    await host.close('t1')
    await open()
    first.emit('console-message', { level: 'info', message: 'alt' })
    expect(line).toHaveBeenCalledOnce()
    view().webContents.emit('console-message', { level: 'info', message: 'neu' })
    expect(line).toHaveBeenLastCalledWith('t1', 'info · neu')
    await host.close('t1')
  })
  it('öffnet einen Gast ohne Preload in der Sandbox und hängt den Debugger vor dem ersten Laden an', async () => {
    const { open, view, policy, events } = setup()
    expect(await open()).toEqual({ tabId: 't1', documentEpoch: 1 })
    const { webPreferences } = view().options
    expect(webPreferences).toMatchObject({ sandbox: true, contextIsolation: true, nodeIntegration: false })
    expect(webPreferences).not.toHaveProperty('preload')
    expect(webPreferences['session']).toBe(electron.sessions.get('studio:1:http://localhost:5173'))
    expect(view().webContents.order).toEqual(['attach', 'load http://localhost:5173/'])
    expect(policy.prepareSession).toHaveBeenCalledOnce()
    expect(policy.prepareSession).toHaveBeenCalledWith(electron.sessions.get('studio:1:http://localhost:5173'), dev)
    expect(policy.prepareGuest).toHaveBeenCalledWith(view().webContents, dev, expect.any(Function))
    expect(events).toContainEqual({
      kind: 'document',
      document: { tabId: 't1', documentEpoch: 1 },
      url: 'http://localhost:5173/',
      title: 'Kunden',
      canGoBack: false,
      canGoForward: false
    })
  })

  it('teilt die Partition einer Quelle zwischen Tabs und leert sie mit dem letzten Tab', async () => {
    const { host, open, policy } = setup()
    await open('t1')
    await open('t2')
    const partition = electron.sessions.get('studio:1:http://localhost:5173')!
    expect(policy.prepareSession).toHaveBeenCalledOnce()
    await host.close('t1')
    expect(partition.clearStorageData).not.toHaveBeenCalled()
    await host.close('t2')
    expect(partition.clearStorageData).toHaveBeenCalledOnce()
  })

  it('weist ab: gleiche Kennung, neunter Tab, eine Adresse, die die Policy abweist, Fenster weg', async () => {
    const { host, open, closeWindow } = setup()
    for (let index = 0; index < 8; index++) await open(`t${index}`)
    expect(await host.open(owner, { tabId: 't0', slot: 0, address: dev })).toEqual({ reason: 'failed' })
    expect(await host.open(owner, { tabId: 't8', slot: 8, address: dev })).toEqual({ reason: 'limit' })
    const other = { pageId: 2 }
    const file = { kind: 'file', root: 'C:/p', entry: 'a.txt' } as never
    expect(await host.open(other, { tabId: 'f', slot: 0, address: file })).toEqual({ reason: 'invalid-address' })
    closeWindow()
    expect(await host.open(other, { tabId: 'u', slot: 0, address: dev })).toEqual({ reason: 'gone' })
  })

  it('räumt einen Gast weg, dessen erstes Laden scheitert; dieselbe Kennung geht danach wieder', async () => {
    const { host, view, events } = setup()
    const failing = host.open(owner, { tabId: 't1', slot: 0, address: dev })
    await vi.waitFor(() => expect(view().webContents.loadURL).toHaveBeenCalled())
    view().webContents.emit('did-fail-load', {}, -102, 'ERR_CONNECTION_REFUSED', 'x', true)
    expect(await failing).toEqual({ reason: 'failed' })
    expect(view().webContents.close).toHaveBeenCalledOnce()
    expect(electron.sessions.get('studio:1:http://localhost:5173')!.clearStorageData).toHaveBeenCalledOnce()
    // Ohne `closed`: Die Oberfläche zeigt den Grund.
    expect(events.filter((event) => event.kind === 'closed')).toEqual([])
    const opened = host.open(owner, { tabId: 't1', slot: 0, address: dev })
    await vi.waitFor(() => expect(electron.views).toHaveLength(2))
    await vi.waitFor(() => expect(view().webContents.loadURL).toHaveBeenCalled())
    view().webContents.navigateTo('http://localhost:5173/')
    expect(await opened).toEqual({ tabId: 't1', documentEpoch: 1 })
  })

  it('ein Redirect des ersten Ladens auf eine andere Herkunft endet als „Adresse blockiert“, nicht als leere Seite', async () => {
    const { host, view, policy } = setup()
    const opened = host.open(owner, { tabId: 't1', slot: 0, address: dev })
    await vi.waitFor(() => expect(view().webContents.loadURL).toHaveBeenCalled())
    // Die Policy hält den Redirect an; Chromium bricht ab (ERR_ABORTED) und hört auf zu laden.
    const blocked = policy.prepareGuest.mock.calls[0]![2] as () => void
    blocked()
    view().webContents.emit('did-fail-load', {}, -3, 'ERR_ABORTED', 'https://example.com/', true)
    view().webContents.emit('did-stop-loading')
    expect(await opened).toEqual({ reason: 'blocked-origin' })
    expect(view().webContents.close).toHaveBeenCalledOnce()
    // Ohne laufende Navigation bleibt das Anhalten folgenlos.
    const second = setup()
    await second.open()
    ;(second.policy.prepareGuest.mock.calls[0]![2] as () => void)()
    expect(second.view().webContents.close).not.toHaveBeenCalled()
  })

  it('meldet jedes Anhängen des Debuggers an die Policy (Abfangregeln aus Ticket 11)', async () => {
    const { host, open, view, policy } = setup()
    await open()
    const contents = view().webContents
    expect(policy.debuggerAttached).toHaveBeenCalledExactlyOnceWith(contents)
    contents.debugger.attached = false
    contents.debugger.emit('detach', {}, 'target closed')
    const reload = host.navigate('t1', { kind: 'reload' })
    contents.navigateTo('http://localhost:5173/')
    await reload
    expect(policy.debuggerAttached).toHaveBeenCalledTimes(2)
  })

  it('lädt nicht, wenn die Session ihre Policy nicht bekommt (Proxy fehlt): alles bleibt zu', async () => {
    const { host, policy, view } = setup()
    policy.prepareSession.mockResolvedValueOnce({ reason: 'capability-unavailable' })
    expect(await host.open(owner, { tabId: 't1', slot: 0, address: dev })).toEqual({
      reason: 'capability-unavailable'
    })
    expect(view().webContents.loadURL).not.toHaveBeenCalled()
    expect(view().webContents.close).toHaveBeenCalledOnce()
  })

  it('lädt erst, wenn die Abfangregeln am Debugger gesetzt sind (S16)', async () => {
    const { host, policy, view } = setup()
    let release = (): void => undefined
    policy.debuggerAttached.mockReturnValueOnce(new Promise<void>((done) => (release = done)))
    const opened = host.open(owner, { tabId: 't1', slot: 0, address: dev })
    await new Promise((done) => setTimeout(done, 5))
    expect(view().webContents.loadURL).not.toHaveBeenCalled()
    release()
    await vi.waitFor(() => expect(view().webContents.loadURL).toHaveBeenCalled())
    view().webContents.navigateTo('http://localhost:5173/')
    expect(await opened).toEqual({ tabId: 't1', documentEpoch: 1 })
  })

  it('lädt nach der Zeitgrenze auch, wenn die Abfangregeln nie antworten; Schließen wartet nicht darauf', async () => {
    vi.useFakeTimers()
    const { host, policy, view } = setup()
    policy.debuggerAttached.mockReturnValueOnce(new Promise<void>(() => undefined))
    void host.open(owner, { tabId: 't1', slot: 0, address: dev })
    await vi.advanceTimersByTimeAsync(2100)
    expect(view().webContents.loadURL).toHaveBeenCalled()
    policy.debuggerAttached.mockReturnValueOnce(new Promise<void>(() => undefined))
    const second = host.open(owner, { tabId: 't2', slot: 1, address: dev })
    await vi.advanceTimersByTimeAsync(10)
    await host.close('t2')
    expect(await second).toEqual({ reason: 'gone' })
  })

  it('meldet ein am Haken oder Proxy abgewiesenes Laden als blocked-origin', async () => {
    const { host, view } = setup()
    const blocked = host.open(owner, { tabId: 't1', slot: 0, address: dev })
    await vi.waitFor(() => expect(view().webContents.loadURL).toHaveBeenCalled())
    view().webContents.emit('did-fail-load', {}, -111, 'ERR_TUNNEL_CONNECTION_FAILED', 'x', true)
    expect(await blocked).toEqual({ reason: 'blocked-origin' })
  })

  it('kennt seine Gäste für die Wächter, auch erst nach dem Konstruktor', async () => {
    const { host, open, view } = setup()
    await open()
    expect(host.isGuest({ pageId: view().webContents.id })).toBe(true)
    expect(host.isGuest({ pageId: 1 })).toBe(false)
    await host.close('t1')
    expect(host.isGuest({ pageId: view().webContents.id })).toBe(false)
  })
})

describe('View-Adapter: Navigation und Dokumentgeneration', () => {
  it('erhöht die Generation je Dokument und meldet den Verlauf des Gastes', async () => {
    const { host, open, view, events } = setup()
    await open()
    const contents = view().webContents
    // Ein Link in der Seite: ein Dokument ohne Aufruf von außen.
    contents.navigationHistory.back = true
    contents.navigateTo('http://localhost:5173/kunden')
    expect(events.at(-1)).toMatchObject({ document: { documentEpoch: 2 }, canGoBack: true })
    const back = host.navigate('t1', { kind: 'back' })
    expect(contents.navigationHistory.goBack).toHaveBeenCalledOnce()
    contents.navigationHistory.back = false
    contents.navigationHistory.forward = true
    contents.navigateTo('http://localhost:5173/')
    expect(await back).toEqual({ tabId: 't1', documentEpoch: 3 })
    expect(await host.navigate('t1', { kind: 'back' })).toEqual({ reason: 'failed' })
    // Sprung in der Seite: dasselbe Dokument.
    const hash = host.navigate('t1', { kind: 'load', address: { ...dev, route: '/#unten' } })
    await vi.waitFor(() => expect(contents.loadURL).toHaveBeenCalledTimes(2))
    contents.emit('did-navigate-in-page', {}, 'http://localhost:5173/#unten', true)
    expect(await hash).toEqual({ tabId: 't1', documentEpoch: 3 })
    const reload = host.navigate('t1', { kind: 'reload' })
    contents.navigateTo('http://localhost:5173/#unten')
    expect(await reload).toEqual({ tabId: 't1', documentEpoch: 4 })
    contents.emit('did-start-loading')
    expect(await host.navigate('t1', { kind: 'stop' })).toEqual({ tabId: 't1', documentEpoch: 4 })
    expect(contents.stop).toHaveBeenCalledOnce()
    contents.emit('did-stop-loading')
    expect(events.filter((event) => event.kind === 'loading')).toEqual([
      { kind: 'loading', tabId: 't1', loading: true },
      { kind: 'loading', tabId: 't1', loading: false }
    ])
  })

  it('gibt failed für einen nicht erreichbaren Dev-Server, übergeht Abbrüche und endet ohne Dokument mit dem alten', async () => {
    const { host, open, view } = setup()
    await open()
    const contents = view().webContents
    const refused = host.navigate('t1', { kind: 'reload' })
    contents.emit('did-fail-load', {}, -3, 'ERR_ABORTED', 'x', true)
    contents.emit('did-fail-load', {}, -102, 'ERR_CONNECTION_REFUSED', 'x', false)
    contents.emit('did-fail-load', {}, -102, 'ERR_CONNECTION_REFUSED', 'x', true)
    expect(await refused).toEqual({ reason: 'failed' })
    const stopped = host.navigate('t1', { kind: 'reload' })
    contents.emit('did-stop-loading')
    expect(await stopped).toEqual({ tabId: 't1', documentEpoch: 1 })
  })

  it('gibt timeout, wenn eine Navigation 30 s kein Dokument bringt', async () => {
    const { host, open } = setup()
    await open()
    vi.useFakeTimers()
    const waiting = host.navigate('t1', { kind: 'reload' })
    await vi.advanceTimersByTimeAsync(30_000)
    expect(await waiting).toEqual({ reason: 'timeout' })
  })

  it('ersetzt den Gast bei einer anderen Quelle: neue Partition, gleiche Lage, Generation läuft weiter', async () => {
    const { host, open, view, window } = setup()
    await open()
    host.place('t1', shown(1))
    const first = view()
    const loaded = host.navigate('t1', {
      kind: 'load',
      address: { kind: 'url', origin: 'http://127.0.0.1:4000', route: '/' }
    })
    await vi.waitFor(() => expect(electron.views).toHaveLength(2))
    await vi.waitFor(() => expect(view().webContents.loadURL).toHaveBeenCalled())
    expect(first.webContents.close).toHaveBeenCalledOnce()
    expect(electron.sessions.get('studio:1:http://localhost:5173')!.clearStorageData).toHaveBeenCalledOnce()
    expect(view().options.webPreferences['session']).toBe(electron.sessions.get('studio:1:http://127.0.0.1:4000'))
    expect(window.contentView.addChildView).toHaveBeenLastCalledWith(boxOf(view()))
    view().webContents.navigateTo('http://127.0.0.1:4000/')
    expect(await loaded).toEqual({ tabId: 't1', documentEpoch: 2 })
  })
})

describe('View-Adapter: Esc und Schließen', () => {
  it('fängt Esc im Gast ab, gibt der App den Fokus und meldet escape; andere Tasten bleiben im Gast', async () => {
    const { open, view, window, events } = setup()
    await open()
    const escape = { preventDefault: vi.fn() }
    view().webContents.emit('before-input-event', escape, { type: 'keyDown', key: 'Escape' })
    expect(escape.preventDefault).toHaveBeenCalledOnce()
    expect(window.webContents.focus).toHaveBeenCalledOnce()
    expect(events.at(-1)).toEqual({ kind: 'escape', tabId: 't1' })
    const letter = { preventDefault: vi.fn() }
    view().webContents.emit('before-input-event', letter, { type: 'keyDown', key: 'a' })
    view().webContents.emit('before-input-event', letter, { type: 'keyUp', key: 'Escape' })
    expect(letter.preventDefault).not.toHaveBeenCalled()
  })

  it('schließt in fester Reihenfolge ohne beforeunload und wartet auf destroyed', async () => {
    const { host, open, view, order, events } = setup()
    await open()
    host.place('t1', shown(1))
    const contents = view().webContents
    contents.order.length = 0
    await host.close('t1')
    order.splice(0, order.indexOf('remove'))
    expect([contents.order[0], order[0], contents.order[1]]).toEqual(['detach', 'remove', 'close'])
    expect(contents.close).toHaveBeenCalledWith()
    expect(events.at(-1)).toEqual({ kind: 'closed', tabId: 't1' })
    // Der eigene Abbau meldet keinen gelösten Debugger.
    expect(events.filter((event) => event.kind === 'debugger-detached')).toEqual([])
    await host.close('t1')
    expect(contents.close).toHaveBeenCalledOnce()
  })

  it('schließt alle Gäste eines Fensters, auch wenn das Fenster schon weg ist', async () => {
    const { host, open, view, window, closeWindow } = setup()
    await open('t1')
    host.place('t1', shown(1))
    await open('t2')
    closeWindow()
    await host.closeScope(owner)
    expect(electron.views.every((found) => found.webContents.destroyed)).toBe(true)
    expect(window.contentView.removeChildView).not.toHaveBeenCalled()
    expect(host.isGuest({ pageId: view().webContents.id })).toBe(false)
  })

  it('schließt den Gast auch, wenn das Fenster beim Abbau schon wirft', async () => {
    const { host, open, view, closeWindow } = setup()
    await open()
    host.place('t1', shown(1))
    closeWindow('dying')
    await host.closeScope(owner)
    expect(view().webContents.close).toHaveBeenCalledOnce()
    expect(view().webContents.destroyed).toBe(true)
  })

  it('gibt nach 2 s auf, wenn destroyed nicht kommt', async () => {
    const { host, open, view } = setup()
    await open()
    view().webContents.close.mockImplementationOnce(() => {})
    vi.useFakeTimers()
    const closing = host.close('t1')
    await vi.advanceTimersByTimeAsync(2000)
    await expect(closing).resolves.toBeUndefined()
  })

  it('meldet closed und gibt die Partition frei, wenn der Gast von selbst endet', async () => {
    const { host, open, view, events } = setup()
    await open()
    view().webContents.destroyed = true
    view().webContents.emit('destroyed')
    await vi.waitFor(() => expect(events.at(-1)).toEqual({ kind: 'closed', tabId: 't1' }))
    expect(electron.sessions.get('studio:1:http://localhost:5173')!.clearStorageData).toHaveBeenCalledOnce()
    expect(await host.freeze('t1')).toEqual({ reason: 'gone' })
  })

  it('nimmt den Container aus dem Fenster, wenn der gezeigte Gast von selbst endet', async () => {
    const { host, open, view, window } = setup()
    await open()
    host.place('t1', shown(1))
    const box = boxOf(view())
    expect(window.contentView.addChildView).toHaveBeenCalledWith(box)
    view().webContents.destroyed = true
    view().webContents.emit('destroyed')
    expect(window.contentView.removeChildView).toHaveBeenCalledWith(box)
  })
})
