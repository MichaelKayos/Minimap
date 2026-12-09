import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { asContents, asWindow, createFakeWindow, type FakeWindow } from '../fake-window'

/** Alle Fenster, die `new BrowserWindow` seit dem letzten Test gebaut hat. */
const electron = vi.hoisted(() => ({
  created: [] as unknown[],
  options: [] as unknown[],
  focused: undefined as unknown,
  zoomFactor: 1,
  openExternal: vi.fn(),
  app: { isPackaged: true },
  menu: { popup: vi.fn() } as { popup: ReturnType<typeof vi.fn> } | null
}))

vi.mock('../../../src/main/app-files', () => ({
  appInfo: () => ({ version: '1', packaged: electron.app.isPackaged, runtime: '1' }),
  bundledFile: (...parts: string[]) => ['C:/repo', ...parts].join('/')
}))
vi.mock('electron', async () => {
  const { createFakeWindow: build } = await import('../fake-window')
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
        loadFile: vi.fn(() => Promise.resolve()),
        setTitleBarOverlay: vi.fn()
      })
      Object.assign(window.webContents, { getZoomFactor: () => electron.zoomFactor })
      electron.created.push(window)
      return window as unknown as BrowserWindow
    }
  }
  return { app: electron.app, BrowserWindow, Menu: { getApplicationMenu: () => electron.menu }, shell: { openExternal: electron.openExternal } }
})

const leave = vi.hoisted(() => ({ askToLeave: vi.fn() }))
vi.mock('../../../src/main/leave', () => leave)
vi.mock('../../../src/main/page-health', () => ({ watchPageHealth: vi.fn() }))
vi.mock('../../../src/main/system-host', () => ({ dialogHost: () => ({ message: vi.fn() }) }))
vi.mock('../../../src/main/logger', () => ({ logError: vi.fn(), logInfo: vi.fn() }))
vi.mock('../../../src/main/language', () => ({ chosenLanguage: () => 'de' }))
const state = vi.hoisted(() => ({ windowStateOf: vi.fn(), rememberWindowState: vi.fn() }))
vi.mock('../../../src/main/window-state-store', () => state)

type Windows = typeof import('../../../src/main/windows')
let windows: Windows

const environment = { path: '/a/nordlicht', name: 'nordlicht' }
const created = (): FakeWindow[] => electron.created as FakeWindow[]

beforeEach(async () => {
  vi.resetModules()
  electron.created.length = 0
  electron.options.length = 0
  electron.focused = undefined
  vi.clearAllMocks()
  state.windowStateOf.mockReturnValue({ x: 10, y: 20, width: 900, height: 600, maximized: false })
  electron.zoomFactor = 1
  electron.app.isPackaged = true
  electron.menu = { popup: vi.fn() }
  windows = await import('../../../src/main/windows')
  windows.setWindowHost('win32')
})
afterEach(() => vi.useRealTimers())

describe('Umgebungs-Fenster', () => {
  it('öffnet ein Fenster mit Titel, gemerkter Größe und Lage und sicheren Einstellungen', () => {
    const { window, opened } = windows.showEnvironmentWindow(environment)
    expect(opened).toBe(true)
    expect(electron.options[0]).toMatchObject({
      title: 'nordlicht – Minimap',
      width: 900,
      height: 600,
      x: 10,
      y: 20,
      webPreferences: { sandbox: true, contextIsolation: true, nodeIntegration: false }
    })
    expect(state.windowStateOf).toHaveBeenCalledWith(environment.path)
    expect(state.rememberWindowState).toHaveBeenCalledWith(environment.path, window)
  })

  it('lässt die Lage weg, wenn keine gemerkt ist, und maximiert, wenn es so gemerkt ist', () => {
    state.windowStateOf.mockReturnValue({ width: 1200, height: 800, maximized: true })
    windows.showEnvironmentWindow(environment)
    expect(electron.options[0]).not.toHaveProperty('x')
    expect(created()[0]!['maximize' as never]).toHaveBeenCalled()
  })

  it('die offene Umgebung kommt nach vorn, auch minimiert, und es entsteht kein zweites Fenster', () => {
    const first = windows.showEnvironmentWindow(environment)
    const window = first.window as unknown as FakeWindow & { minimized: boolean; restore: ReturnType<typeof vi.fn> }
    window.minimized = true
    const again = windows.showEnvironmentWindow(environment)
    expect(again).toEqual({ window: first.window, page: first.page, opened: false })
    expect(created()).toHaveLength(1)
    expect(window.restore).toHaveBeenCalledOnce()
    expect(window.show).toHaveBeenCalledOnce()
    expect(window.focus).toHaveBeenCalledOnce()
  })

  it('nimmt die Umgebung nach dem Schließen heraus; ein neues Öffnen baut ein neues Fenster', () => {
    const { window } = windows.showEnvironmentWindow(environment)
    expect(windows.environmentOf((window as unknown as FakeWindow).webContents as never)).toEqual(environment)
    ;(window as unknown as FakeWindow).emit('closed')
    expect(windows.environmentPages()).toEqual([])
    expect(windows.showEnvironmentWindow(environment).opened).toBe(true)
  })

  it('kennt Umgebung und Seite je Fenster', () => {
    const one = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow
    const two = windows.showEnvironmentWindow({ path: '/b', name: 'b' }).window as unknown as FakeWindow
    expect(windows.environmentOf(asContents(two.webContents))).toEqual({ path: '/b', name: 'b' })
    expect(windows.environmentOf(asContents(createFakeWindow().webContents))).toBeNull()
    expect(windows.environmentPages().map((entry) => entry.page)).toEqual([one.webContents, two.webContents])
  })

  it('lässt den Titel der Seite den Namen nicht ersetzen und hält die Seite in der App', () => {
    const window = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow
    const title = { preventDefault: vi.fn() }
    window.emit('page-title-updated', title)
    expect(title.preventDefault).toHaveBeenCalled()

    window.webContents.url = 'file:///app/index.html'
    const away = { url: 'https://fremd.example/', preventDefault: vi.fn() }
    window.webContents.emit('will-navigate', away)
    expect(away.preventDefault).toHaveBeenCalled()
  })

  it('lehnt jedes `window.open` ab und öffnet nichts; Links gehen über `app.openExternal`', () => {
    const window = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow
    const handler = window.webContents.setWindowOpenHandler.mock.calls[0]![0] as (details: { url: string }) => unknown
    expect(handler({ url: 'https://example.com/' })).toEqual({ action: 'deny' })
    expect(handler({ url: 'file:///etc/passwd' })).toEqual({ action: 'deny' })
    expect(electron.openExternal).not.toHaveBeenCalled()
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
    const window = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow & {
      setTitleBarOverlay: ReturnType<typeof vi.fn>
    }
    electron.zoomFactor = 1.728
    window.webContents.emit('did-finish-load')
    expect(window.setTitleBarOverlay).toHaveBeenCalledWith({ height: 69 })
  })

  it('macOS: Ampel statt Fensterknöpfen', async () => {
    vi.resetModules()
    windows = await import('../../../src/main/windows')
    windows.setWindowHost('darwin')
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
    vi.resetModules()
    windows = await import('../../../src/main/windows')
    windows.setWindowHost('darwin')
    windows.showStartWindow()
    expect(electron.options[1]).not.toHaveProperty('icon')
  })

  it('ohne bekanntes System baut es kein Fenster', async () => {
    vi.resetModules()
    windows = await import('../../../src/main/windows')
    expect(() => windows.showStartWindow()).toThrow(/System/)
  })

  it('öffnet das App-Menü am Fenster der Seite, in Pixeln des Fensters (☰ und Alt allein)', () => {
    const { window, page } = windows.showEnvironmentWindow(environment)
    electron.zoomFactor = 1.2
    windows.showAppMenuOn('win32', page, { x: 6, y: 35 })
    expect(electron.menu!.popup).toHaveBeenCalledExactlyOnceWith({ window, x: 7, y: 42 })
  })

  it('ohne Fenster der Seite, ohne Menü oder unter macOS öffnet es nichts', () => {
    const { page } = windows.showEnvironmentWindow(environment)
    const popup = electron.menu!.popup
    windows.showAppMenuOn('darwin', page, { x: 0, y: 40 })
    windows.showAppMenuOn('win32', { id: -1 }, { x: 0, y: 40 })
    electron.menu = null
    windows.showAppMenuOn('linux', page, { x: 0, y: 40 })
    expect(popup).not.toHaveBeenCalled()
  })
})

describe('Rückfrage beim Schließen', () => {
  const closeEvent = () => ({ preventDefault: vi.fn() })

  it('hält das Fenster an, fragt, und schließt bei „ja“', async () => {
    leave.askToLeave.mockResolvedValue(true)
    const window = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow
    const event = closeEvent()
    window.emit('close', event)
    expect(event.preventDefault).toHaveBeenCalled()
    expect(leave.askToLeave).toHaveBeenCalledWith(window.webContents)
    await vi.waitFor(() => expect(window.close).toHaveBeenCalledOnce())
    // Das erneute close geht ohne Rückfrage durch.
    expect(leave.askToLeave).toHaveBeenCalledOnce()
  })

  it('lässt das Fenster bei „Abbrechen“ offen und fragt danach wieder', async () => {
    leave.askToLeave.mockResolvedValue(false)
    const window = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow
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
    const window = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow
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
    const window = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow
    window.emit('close', closeEvent())
    window.destroy()
    answer(true)
    await Promise.resolve()
    await Promise.resolve()
    expect(window.close).not.toHaveBeenCalled()
  })

  it('fragt nach allowClosing nicht mehr (die App beendet sich)', () => {
    const window = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow
    windows.allowClosing()
    const event = closeEvent()
    window.emit('close', event)
    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(leave.askToLeave).not.toHaveBeenCalled()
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
    expect(windows.startPage()).toBe(created()[0]!.webContents)
  })

  it('baut die Startseite nach dem Schließen neu auf', () => {
    windows.showStartWindow()
    created()[0]!.emit('closed')
    expect(windows.startPage()).toBeUndefined()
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

    const other = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow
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

  it('focusPage holt das Fenster zu einer Seite nach vorn, auch über eine andere Hülle mit derselben id', () => {
    const window = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow
    windows.focusPage(asContents(window.webContents))
    expect(window.focus).toHaveBeenCalledOnce()
    windows.focusPage({ id: window.webContents.id })
    expect(window.focus).toHaveBeenCalledTimes(2)
    windows.focusPage(asContents(createFakeWindow().webContents))
  })

  it('isAppPage: im Paket nur die Seite der App', () => {
    expect(windows.isAppPage('https://fremd.example/')).toBe(false)
  })
})

describe('Register nach Seite (technik/75)', () => {
  it('environmentOf: die Umgebung einer Seite, nach ihrer id; die Startseite und fremde Seiten haben keine', () => {
    const page = windows.showEnvironmentWindow(environment).page
    windows.showStartWindow()
    const start = windows.startPage()!

    expect(windows.environmentOf(page)).toEqual(environment)
    expect(windows.environmentOf({ id: page.id })).toEqual(environment)
    expect(windows.environmentOf(start)).toBeNull()
    expect(windows.environmentOf(asContents(createFakeWindow().webContents))).toBeNull()
  })

  it('environmentOf: Ein zerstörtes Fenster zeigt keine Umgebung mehr', () => {
    const { window, page } = windows.showEnvironmentWindow(environment)
    ;(window as unknown as FakeWindow).destroy()
    expect(windows.environmentOf(page)).toBeNull()
  })

  it('focusedPage: die Seite im Fenster mit Fokus, ohne Fokus null', () => {
    expect(windows.focusedPage()).toBeNull()
    const window = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow
    electron.focused = window
    expect(windows.focusedPage()).toBe(window.webContents)
  })

  it('environmentPages: die Seiten aller Umgebungs-Fenster mit ihrer Umgebung, ohne die Startseite', () => {
    windows.showStartWindow()
    const one = windows.showEnvironmentWindow(environment).page
    const two = windows.showEnvironmentWindow({ path: '/b', name: 'b' }).page
    expect(windows.environmentPages()).toEqual([
      { environment, page: one },
      { environment: { path: '/b', name: 'b' }, page: two }
    ])
  })

  it('windowRefOf und pageOfWindow führen von der Seite zum Fenster und zurück', () => {
    const { window, page } = windows.showEnvironmentWindow(environment)
    expect(windows.windowRefOf(page)).toBe(window)
    expect(windows.pageOfWindow(window)).toBe(page)
    expect(windows.pageOfWindow(undefined)).toBeNull()
    expect(windows.pageOfWindow(asWindow(createFakeWindow()))).toBeNull()
    ;(window as unknown as FakeWindow).destroy()
    expect(windows.windowRefOf(page)).toBeNull()
    expect(windows.pageOfWindow(window)).toBeNull()
  })

  it('appPages und openWindows: nur offene Fenster', () => {
    const one = windows.showEnvironmentWindow(environment).window as unknown as FakeWindow
    const two = windows.showEnvironmentWindow({ path: '/b', name: 'b' }).window as unknown as FakeWindow
    one.destroy()
    expect(windows.appPages()).toEqual([two.webContents])
    expect(windows.openWindows()).toEqual([two])
  })
})
