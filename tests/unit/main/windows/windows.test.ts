/**
 * Die Fenster der App (`windows/windows.ts`) mit dem Adapter für Electron
 * (`adapters/electron/windows.ts`) über einem nachgebauten `BrowserWindow`.
 */
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import { absolutePath } from '@src/shared/brands'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createWindowScopes } from '@src/main/page/window-scope'
import { asContents, asWindow, createFakeWindow, type FakeWindow } from '../../fake-window'
import { session } from '../../builders'
import type { AppData } from '@src/main/ports/app-data'
import type { PlatformId } from '@src/main/ports/host-platform'
import type { AppWindows } from '@src/main/windows/windows'
import { watchPageHealth } from '@src/main/page/page-health'

/** Alle Fenster, die `new BrowserWindow` seit dem letzten Test gebaut hat. */
const electron = vi.hoisted(() => ({
  created: [] as unknown[],
  options: [] as unknown[],
  focused: undefined as unknown,
  zoomFactor: 1,
  openExternal: vi.fn(),
  app: { isPackaged: true },
  protocol: { registerSchemesAsPrivileged: vi.fn(), handle: vi.fn() }
}))

vi.mock('electron', async () => {
  const { createFakeWindow: build } = await import('../../fake-window')
  class BrowserWindow {
    static getFocusedWindow = () => electron.focused
    static getAllWindows = () => electron.created
    static fromWebContents = (contents: unknown) =>
      electron.created.find((window) => (window as FakeWindow).webContents === contents)
    constructor(options: unknown) {
      electron.options.push(options)
      const window = Object.assign(build(), {
        minimized: false,
        isMinimized() {
          return this.minimized
        },
        restore: vi.fn(function (this: { minimized: boolean }) {
          this.minimized = false
        }),
        maximize: vi.fn(),
        loadURL: vi.fn(() => Promise.resolve()),
        setTitleBarOverlay: vi.fn()
      })
      Object.assign(window.webContents, { getZoomFactor: () => electron.zoomFactor })
      electron.created.push(window)
      return window as unknown as BrowserWindow
    }
  }
  return {
    app: electron.app,
    BrowserWindow,
    shell: { openExternal: electron.openExternal },
    protocol: electron.protocol,
    // Für den Punkt am Fenster (`attention-window.ts`).
    nativeImage: { createFromBitmap: () => ({}) }
  }
})

vi.mock('@src/main/page/page-health', () => ({ watchPageHealth: vi.fn() }))
const state = vi.hoisted(() => ({ windowStateOf: vi.fn(), rememberWindowState: vi.fn() }))
vi.mock('@src/main/windows/window-state-store', () => state)

type Windows = typeof import('@src/main/adapters/electron/windows') & AppWindows
let windows: Windows
/** Hat der Ablauf zum Beenden die Rückfrage hinter sich (`app/quit-flow.ts`)? */
let quitting = false
const appData = {} as AppData
const dialog = { message: vi.fn() }
/** Die Rückfrage vor dem Schließen, ersetzt; der Zusammenbau reicht sie (technik/170). */
const leave = { askToLeave: vi.fn() }
/** Die Rückfrage nach Shells mit laufendem Programm (terminal/44), ersetzt; ohne solche `true`. */
const mayCloseShells = vi.fn(async (_page: unknown) => true)
/** Die Bereiche der Fenster, wie der Zusammenbau sie reicht. */
const scopes = createWindowScopes(vi.fn())

/** Das Protokoll, das der Zusammenbau sonst reicht. */
const log = { error: vi.fn(), info: vi.fn() }
/** Die Bildschirme, wie `AppShell.workAreas` sie meldet. */
const workAreas = [{ x: 0, y: 0, width: 1920, height: 1040 }]

/** Die Fenster, wie der Zusammenbau sie anlegt, für das System `host`. */
async function load(host: PlatformId = 'win32'): Promise<Windows> {
  const adapter = await import('@src/main/adapters/electron/windows')
  const { createWindows } = await import('@src/main/windows/windows')
  const native = adapter.electronWindowHost({ host, packaged: electron.app.isPackaged, log })
  return {
    ...adapter,
    ...createWindows(native, {
      host,
      appFiles: {
        info: () => ({ version: '1', packaged: electron.app.isPackaged, runtime: '1' }),
        bundled: (...parts: string[]) => ['C:/repo', ...parts].join('/'),
        logFolder: () => 'C:/Users/x/AppData/Roaming/Minimap/logs'
      },
      appData,
      language: { chosenLanguage: () => 'de' },
      dialog,
      scopeOf: scopes.scopeOf,
      leave,
      mayCloseShells,
      log,
      workAreas: () => workAreas,
      quitting: () => quitting
    })
  }
}

const environment = { path: absolutePath('/a/nordlicht'), name: 'nordlicht' }
const created = (): FakeWindow[] => electron.created as FakeWindow[]
/** Das Fake-Fenster zur Seite: Heraus gibt `windows.ts` nur Seiten (technik/118). */
const windowOf = (page: { id: number }): FakeWindow => created().find((window) => window.webContents.id === page.id)!
/** Öffnet die Umgebung und gibt ihr Fenster zurück. */
const openWindow = (shown: OpenEnvironment): FakeWindow => windowOf(windows.showEnvironmentWindow(shown).page)
const registry = () => windows.registry

beforeEach(async () => {
  electron.created.length = 0
  electron.options.length = 0
  electron.focused = undefined
  vi.clearAllMocks()
  state.windowStateOf.mockReturnValue({ x: 10, y: 20, width: 900, height: 600, maximized: false })
  electron.zoomFactor = 1
  electron.app.isPackaged = true
  quitting = false
  mayCloseShells.mockResolvedValue(true)
  windows = await load()
})
afterEach(() => vi.useRealTimers())

describe('Umgebungs-Fenster', () => {
  it('öffnet ein Fenster mit Titel, gemerkter Größe und Lage und sicheren Einstellungen', () => {
    const { page, opened } = windows.showEnvironmentWindow(environment)
    const window = windowOf(page)
    expect(opened).toBe(true)
    expect(electron.options[0]).toMatchObject({
      title: 'nordlicht – Minimap',
      width: 900,
      height: 600,
      x: 10,
      y: 20,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false, spellcheck: false }
    })
    expect(state.windowStateOf).toHaveBeenCalledWith(appData, environment.path, workAreas, log)
    expect(state.rememberWindowState).toHaveBeenCalledWith(
      appData,
      environment.path,
      expect.objectContaining({ page: window.webContents }),
      log
    )
  })

  it('lässt die Lage weg, wenn keine gemerkt ist, und maximiert, wenn es so gemerkt ist', () => {
    state.windowStateOf.mockReturnValue({ width: 1200, height: 800, maximized: true })
    windows.showEnvironmentWindow(environment)
    expect(electron.options[0]).not.toHaveProperty('x')
    expect(created()[0]!['maximize' as never]).toHaveBeenCalled()
  })

  it('die offene Umgebung kommt nach vorn, auch minimiert, und es entsteht kein zweites Fenster', () => {
    const first = windows.showEnvironmentWindow(environment)
    const window = windowOf(first.page) as FakeWindow & { minimized: boolean; restore: ReturnType<typeof vi.fn> }
    window.minimized = true
    const again = windows.showEnvironmentWindow(environment)
    expect(again).toEqual({ page: first.page, opened: false })
    expect(created()).toHaveLength(1)
    expect(window.restore).toHaveBeenCalledOnce()
    expect(window.show).toHaveBeenCalledOnce()
    expect(window.focus).toHaveBeenCalledOnce()
  })

  it('nimmt die Umgebung nach dem Schließen heraus; ein neues Öffnen baut ein neues Fenster', () => {
    const window = openWindow(environment)
    expect(registry().environmentOf(window.webContents)).toEqual(environment)
    window.emit('closed')
    expect(registry().environmentPages()).toEqual([])
    expect(windows.showEnvironmentWindow(environment).opened).toBe(true)
  })

  it('kennt Umgebung und Seite je Fenster', () => {
    const one = openWindow(environment)
    const two = openWindow({ path: absolutePath('/b'), name: 'b' })
    expect(registry().environmentOf(asContents(two.webContents))).toEqual({ path: '/b', name: 'b' })
    expect(registry().environmentOf(asContents(createFakeWindow().webContents))).toBeNull()
    expect(
      registry()
        .environmentPages()
        .map((entry) => entry.page)
    ).toEqual([one.webContents, two.webContents])
  })

  it('lässt den Titel der Seite den Namen nicht ersetzen', () => {
    const window = openWindow(environment)
    const title = { preventDefault: vi.fn() }
    window.emit('page-title-updated', title)
    expect(title.preventDefault).toHaveBeenCalled()
  })

  it('scheitert das Laden, zeigt das Fenster eine Meldung mit dem Ordner der Protokolle (technik/182)', async () => {
    const actual = await vi.importActual<typeof import('@src/main/page/page-health')>('@src/main/page/page-health')
    vi.mocked(watchPageHealth).mockImplementationOnce(actual.watchPageHealth)
    dialog.message.mockResolvedValue(0)
    const window = openWindow(environment)
    window.webContents.emit('did-fail-load', {}, -6, 'ERR_FILE_NOT_FOUND', 'app://minimap/index.html', true)
    await vi.waitFor(() => expect(window.webContents.reload).toHaveBeenCalledOnce())
    expect(dialog.message).toHaveBeenCalledWith(window.webContents, {
      kind: 'error',
      message: 'Die Ansicht ließ sich nicht laden',
      detail: expect.stringContaining('C:/Users/x/AppData/Roaming/Minimap/logs'),
      buttons: ['Neu laden', 'Fenster schließen'],
      defaultId: 0,
      cancelId: 1
    })
    expect(log.error).toHaveBeenCalledWith('Oberfläche laden', expect.any(Error))
  })

  it('fragt bei einer hängenden Seite „Neu laden“ oder „Warten“ (technik/182)', async () => {
    const window = openWindow(environment)
    const ask = vi.mocked(watchPageHealth).mock.calls[0]![1]
    dialog.message.mockResolvedValue(1)
    await expect(ask('unresponsive')).resolves.toBe('wait')
    expect(dialog.message).toHaveBeenLastCalledWith(
      window.webContents,
      expect.objectContaining({ message: 'Die Ansicht reagiert nicht', buttons: ['Neu laden', 'Warten'] })
    )
    await expect(ask('crashed')).resolves.toBe('close')
    dialog.message.mockResolvedValue(0)
    await expect(ask('crashed')).resolves.toBe('reload')
  })

  it('öffnet die Entwicklerwerkzeuge der Seite aus dem Menü „Diagnose“ (technik/182)', () => {
    const window = openWindow(environment)
    windows.openDevTools(window.webContents)
    expect(window.webContents.openDevTools).toHaveBeenCalledOnce()
    windows.openDevTools({ id: -1 })
    expect(window.webContents.openDevTools).toHaveBeenCalledOnce()
  })
})

describe('Eigener Fensterrahmen (app-rahmen/28)', () => {
  it('ohne Titelleiste und Menüleiste des Systems; die Fensterknöpfe in den Farben der App, 40 px hoch', () => {
    windows.showStartWindow()
    windows.showEnvironmentWindow(environment)
    for (const options of electron.options) {
      expect(options).toMatchObject({
        titleBarStyle: 'hidden',
        titleBarOverlay: { color: '#15191f', symbolColor: '#a4afbf', height: 40 }
      })
    }
  })

  it('setzt die Fensterknöpfe nach dem Laden auf die Höhe beim Zoom des Fensters', () => {
    const window = openWindow(environment) as FakeWindow & {
      setTitleBarOverlay: ReturnType<typeof vi.fn>
    }
    electron.zoomFactor = 1.728
    window.webContents.emit('did-finish-load')
    expect(window.setTitleBarOverlay).toHaveBeenCalledWith({ height: 69 })
  })

  it('macOS: Ampel statt Fensterknöpfen', async () => {
    windows = await load('darwin')
    windows.showStartWindow()
    expect(electron.options[0]).toMatchObject({ titleBarStyle: 'hidden', trafficLightPosition: { x: 14, y: 13 } })
    expect(electron.options[0]).not.toHaveProperty('titleBarOverlay')
  })

  it('beim Entwickeln trägt das Fenster das Symbol von Minimap, nicht das von Electron', async () => {
    electron.app.isPackaged = false
    windows.showStartWindow()
    expect(electron.options[0]).toMatchObject({ icon: expect.stringMatching(/repo[\\/]build[\\/]icon\.png$/) })
  })

  it('im Paket und unter macOS kein Symbol am Fenster: das Programm bzw. das Dock trägt es', async () => {
    windows.showStartWindow()
    expect(electron.options[0]).not.toHaveProperty('icon')
    electron.app.isPackaged = false
    windows = await load('darwin')
    windows.showStartWindow()
    expect(electron.options[1]).not.toHaveProperty('icon')
  })
})

describe('Rückfrage beim Schließen', () => {
  const closeEvent = () => ({ preventDefault: vi.fn() })

  it('hält das Fenster an, fragt, und schließt bei „ja“', async () => {
    leave.askToLeave.mockResolvedValue(true)
    const window = openWindow(environment)
    const event = closeEvent()
    window.emit('close', event)
    expect(event.preventDefault).toHaveBeenCalled()
    expect(leave.askToLeave).toHaveBeenCalledWith(window.webContents, dialog, scopes.scopeOf)
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledOnce())
    // Das erneute close geht ohne Rückfrage durch.
    expect(leave.askToLeave).toHaveBeenCalledOnce()
  })

  it('lässt das Fenster bei „Abbrechen“ offen und fragt danach wieder', async () => {
    leave.askToLeave.mockResolvedValue(false)
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(leave.askToLeave).toHaveBeenCalledOnce())
    await Promise.resolve()
    await Promise.resolve()
    expect(window.close).not.toHaveBeenCalled()
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(leave.askToLeave).toHaveBeenCalledTimes(2))
  })

  it('fragt nur einmal, solange die Antwort aussteht', async () => {
    let answer!: (allowed: boolean) => void
    leave.askToLeave.mockReturnValue(new Promise<boolean>((resolve) => (answer = resolve)))
    const window = openWindow(environment)
    const first = closeEvent()
    const second = closeEvent()
    window.emit('close', first)
    window.emit('close', second)
    expect(first.preventDefault).toHaveBeenCalled()
    expect(second.preventDefault).toHaveBeenCalled()
    expect(leave.askToLeave).toHaveBeenCalledOnce()
    answer(false)
  })

  it('schließt ein Fenster nicht, das inzwischen zerstört ist', async () => {
    let answer!: (allowed: boolean) => void
    leave.askToLeave.mockReturnValue(new Promise<boolean>((resolve) => (answer = resolve)))
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    window.destroy()
    answer(true)
    await Promise.resolve()
    await Promise.resolve()
    expect(window.close).not.toHaveBeenCalled()
  })

  it('fragt nach den ungespeicherten Änderungen nach den Shells und schließt bei „Schließen“ (terminal/44)', async () => {
    leave.askToLeave.mockResolvedValue(true)
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledOnce())
    expect(mayCloseShells).toHaveBeenCalledExactlyOnceWith(window.webContents)
  })

  it('lässt das Fenster offen, wenn die Rückfrage nach den Shells abgelehnt wird, und fragt danach wieder', async () => {
    leave.askToLeave.mockResolvedValue(true)
    mayCloseShells.mockResolvedValue(false)
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(mayCloseShells).toHaveBeenCalledOnce())
    await Promise.resolve()
    await Promise.resolve()
    expect(window.close).not.toHaveBeenCalled()
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(mayCloseShells).toHaveBeenCalledTimes(2))
  })

  it('fragt nicht nach Shells, wenn schon die Frage nach ungespeicherten Änderungen abgelehnt wurde', async () => {
    leave.askToLeave.mockResolvedValue(false)
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(leave.askToLeave).toHaveBeenCalledOnce())
    await Promise.resolve()
    await Promise.resolve()
    expect(mayCloseShells).not.toHaveBeenCalled()
  })

  it('`closePage` stellt dieselbe Frage wie das Schließen des Fensters', async () => {
    leave.askToLeave.mockResolvedValue(true)
    mayCloseShells.mockResolvedValue(false)
    const window = openWindow(environment)
    // Wie Electron: `close()` meldet `close`, das sich anhalten lässt.
    const event = closeEvent()
    window.close.mockImplementationOnce(() => void window.emit('close', event))
    windows.registry.closePage(window.webContents.id)
    expect(event.preventDefault).toHaveBeenCalled()
    await vi.waitFor(() => expect(mayCloseShells).toHaveBeenCalledExactlyOnceWith(window.webContents))
    await Promise.resolve()
    await Promise.resolve()
    expect(window.close).toHaveBeenCalledOnce()
    expect(window.isDestroyed()).toBe(false)
  })

  it('`closePage` mit `shellsAsked` fragt nach ungespeicherten Änderungen, nicht noch einmal nach Shells (Entscheidung 18)', async () => {
    leave.askToLeave.mockResolvedValue(true)
    const window = openWindow(environment)
    window.close.mockImplementationOnce(() => void window.emit('close', closeEvent()))
    windows.registry.closePage(window.webContents.id, { shellsAsked: true })
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledTimes(2))
    expect(leave.askToLeave).toHaveBeenCalledOnce()
    expect(mayCloseShells).not.toHaveBeenCalled()
  })

  it('gilt `shellsAsked` nur einmal: Nach „Abbrechen“ fragt das nächste Schließen wieder nach Shells', async () => {
    leave.askToLeave.mockResolvedValueOnce(false).mockResolvedValue(true)
    mayCloseShells.mockResolvedValue(false)
    const window = openWindow(environment)
    window.close.mockImplementationOnce(() => void window.emit('close', closeEvent()))
    windows.registry.closePage(window.webContents.id, { shellsAsked: true })
    await vi.waitFor(() => expect(leave.askToLeave).toHaveBeenCalledOnce())
    await Promise.resolve()
    await Promise.resolve()
    expect(mayCloseShells).not.toHaveBeenCalled()
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(mayCloseShells).toHaveBeenCalledExactlyOnceWith(window.webContents))
  })

  it('`shellsAsked` bleibt nicht hängen, wenn schon eine Frage aussteht: Das nächste Schließen fragt nach Shells', async () => {
    let answer: (allowed: boolean) => void = () => {}
    leave.askToLeave.mockReturnValueOnce(new Promise<boolean>((resolve) => (answer = resolve))).mockResolvedValue(true)
    mayCloseShells.mockResolvedValue(false)
    const window = openWindow(environment)
    window.emit('close', closeEvent())
    window.close.mockImplementationOnce(() => void window.emit('close', closeEvent()))
    windows.registry.closePage(window.webContents.id, { shellsAsked: true })
    answer(false)
    await vi.waitFor(() => expect(leave.askToLeave).toHaveBeenCalledOnce())
    await Promise.resolve()
    await Promise.resolve()
    window.emit('close', closeEvent())
    await vi.waitFor(() => expect(mayCloseShells).toHaveBeenCalledExactlyOnceWith(window.webContents))
  })

  it('Neuladen fragt weder nach ungespeicherten Änderungen noch nach Shells (Entscheidung 9)', async () => {
    const window = openWindow(environment)
    window.webContents.reload()
    window.webContents.emit('did-navigate')
    await Promise.resolve()
    expect(leave.askToLeave).not.toHaveBeenCalled()
    expect(mayCloseShells).not.toHaveBeenCalled()
    expect(window.close).not.toHaveBeenCalled()
  })

  it('fragt nicht mehr, wenn der Ablauf zum Beenden die Rückfrage hinter sich hat', () => {
    const window = openWindow(environment)
    quitting = true
    const event = closeEvent()
    window.emit('close', event)
    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(leave.askToLeave).not.toHaveBeenCalled()
    expect(mayCloseShells).not.toHaveBeenCalled()
  })

  it('die Startseite fragt nie', () => {
    windows.showStartWindow()
    const window = created()[0]!
    const event = closeEvent()
    window.emit('close', event)
    expect(event.preventDefault).not.toHaveBeenCalled()
  })
})

describe('Startseite und nach vorn holen', () => {
  it('zeigt die Startseite einmal und holt sie danach nach vorn', () => {
    windows.showStartWindow()
    windows.showStartWindow()
    expect(created()).toHaveLength(1)
    expect(electron.options[0]).toMatchObject({ title: 'Minimap' })
    expect(created()[0]!.focus).toHaveBeenCalledOnce()
    expect(registry().startPage()).toBe(created()[0]!.webContents)
  })

  it('baut die Startseite nach dem Schließen neu auf', () => {
    windows.showStartWindow()
    created()[0]!.emit('closed')
    expect(registry().startPage()).toBeNull()
    windows.showStartWindow()
    expect(created()).toHaveLength(2)
  })

  it('meldet der Startseite die Liste, wenn sie offen ist', () => {
    windows.updateStartWindow([])
    windows.showStartWindow()
    windows.updateStartWindow([])
    expect(created()[0]!.webContents.send).toHaveBeenCalledOnce()
  })

  it('bringAppToFront: das Fenster mit Fokus, sonst irgendein offenes, sonst die Startseite', () => {
    windows.bringAppToFront()
    expect(created()).toHaveLength(1)

    const other = openWindow(environment)
    const focused = Object.assign(createFakeWindow(), { isMinimized: () => false, restore: vi.fn() })
    electron.focused = focused
    windows.bringAppToFront()
    expect(focused.focus).toHaveBeenCalled()
    expect(other.focus).not.toHaveBeenCalled()

    electron.focused = undefined
    created()[0]!.destroy()
    windows.bringAppToFront()
    expect(other.focus).toHaveBeenCalled()
  })

  it('focusPage holt das Fenster zu einer Seite nach vorn, nur nach ihrer id', () => {
    const window = openWindow(environment)
    registry().focusPage(window.webContents.id)
    expect(window.focus).toHaveBeenCalledOnce()
    registry().focusPage(createFakeWindow().webContents.id)
    expect(window.focus).toHaveBeenCalledOnce()
  })

  it('isAppPage: im Paket nur die Seite der App, über app:// statt file:// (technik/181)', () => {
    const urls = ['app://minimap/index.html', 'file:///app/index.html', 'https://fremd.example/']
    expect(urls.map((url) => windows.isAppPage(url))).toEqual([true, false, false])
  })

  it('im Paket lädt die Seite über app://; das Schema ist vor „bereit“ als sicher gemeldet (technik/181)', () => {
    windows.showStartWindow()
    expect(created()[0]!['loadURL' as never]).toHaveBeenCalledWith('app://minimap/index.html')
    expect(electron.protocol.registerSchemesAsPrivileged).toHaveBeenCalledWith([
      { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }
    ])
    expect(electron.protocol.handle).toHaveBeenCalledWith('app', expect.any(Function))
  })
})

describe('Fenster-Register nach Seite (technik/75, technik/118)', () => {
  it('environmentOf: die Umgebung einer Seite, nach ihrer id; die Startseite und fremde Seiten haben keine', () => {
    const page = windows.showEnvironmentWindow(environment).page
    windows.showStartWindow()
    const start = registry().startPage()!

    expect(registry().environmentOf(page)).toEqual(environment)
    expect(registry().environmentOf({ id: page.id })).toEqual(environment)
    expect(registry().environmentOf(start)).toBeNull()
    expect(registry().environmentOf(asContents(createFakeWindow().webContents))).toBeNull()
  })

  it('environmentOf: Ein zerstörtes Fenster zeigt keine Umgebung mehr', () => {
    const { page } = windows.showEnvironmentWindow(environment)
    windowOf(page).destroy()
    expect(registry().environmentOf(page)).toBeNull()
  })

  it('focusedPage: die Seite im Fenster mit Fokus, ohne Fokus null', () => {
    expect(registry().focusedPage()).toBeNull()
    const window = openWindow(environment)
    electron.focused = window
    expect(registry().focusedPage()).toBe(window.webContents)
  })

  it('environmentPages: die Seiten aller Umgebungs-Fenster mit ihrer Umgebung, ohne die Startseite', () => {
    windows.showStartWindow()
    const one = windows.showEnvironmentWindow(environment).page
    const two = windows.showEnvironmentWindow({ path: absolutePath('/b'), name: 'b' }).page
    expect(registry().environmentPages()).toEqual([
      { environment, page: one },
      { environment: { path: '/b', name: 'b' }, page: two }
    ])
  })

  it('windowOfPage und pageOfWindow führen von der Seite zum Fenster und zurück', () => {
    const { page } = windows.showEnvironmentWindow(environment)
    const window = asWindow(windowOf(page))
    expect(windows.windowOfPage(page)).toBe(window)
    expect(windows.browserWindowOf(page)).toBe(window)
    expect(windows.pageOfWindow(window)).toBe(page)
    expect(windows.pageOfWindow(undefined)).toBeNull()
    expect(windows.pageOfWindow(asWindow(createFakeWindow()))).toBeNull()
    windowOf(page).destroy()
    expect(windows.windowOfPage(page)).toBeNull()
    expect(windows.pageOfWindow(window)).toBeNull()
  })

  it('pages: die Seiten aller offenen Fenster, auch der Startseite', () => {
    windows.showStartWindow()
    const one = openWindow(environment)
    const two = openWindow({ path: absolutePath('/b'), name: 'b' })
    one.destroy()
    expect(registry().pages()).toEqual([created()[0]!.webContents, two.webContents])
  })

  it('closePage schließt das Fenster der Seite nach ihrer id; ohne Fenster geschieht nichts', () => {
    const window = openWindow(environment)
    quitting = true
    registry().closePage(createFakeWindow().webContents.id)
    expect(window.close).not.toHaveBeenCalled()
    registry().closePage(window.webContents.id)
    expect(window.close).toHaveBeenCalledOnce()
    expect(registry().environmentPages()).toEqual([])
  })

  it('setProgress zeigt den Fortschritt in Taskleiste und Titel und nimmt ihn wieder weg', () => {
    const window = openWindow(environment)
    const id = window.webContents.id
    window.title = 'nordlicht – Minimap'
    registry().setProgress(id, 'Sessions werden beendet …')
    expect(window.setProgressBar).toHaveBeenLastCalledWith(2, { mode: 'indeterminate' })
    expect(window.title).toBe('nordlicht – Minimap – Sessions werden beendet …')
    registry().setProgress(id, undefined)
    expect(window.setProgressBar).toHaveBeenLastCalledWith(-1)
    expect(window.title).toBe('nordlicht – Minimap')
    // Ein Fenster, das inzwischen zu ist, bleibt still.
    window.destroy()
    registry().setProgress(id, 'später')
    expect(window.setProgressBar).toHaveBeenCalledTimes(2)
  })

  it('showAttention zeigt die wartenden Sessions am Fenster der Seite', () => {
    const window = openWindow(environment)
    registry().showAttention(window.webContents.id, 'nordlicht', [session({ id: 'a', status: 'running' })])
    registry().showAttention(window.webContents.id, 'nordlicht', [session({ id: 'a', status: 'needs-you' })])
    expect(window.title).toBe('(1) nordlicht – Minimap')
    expect(window.flashFrame).toHaveBeenCalledWith(true)
    registry().showAttention(createFakeWindow().webContents.id, 'fremd', [session({ id: 'b', status: 'needs-you' })])
    expect(window.flashFrame).toHaveBeenCalledOnce()
  })
})
