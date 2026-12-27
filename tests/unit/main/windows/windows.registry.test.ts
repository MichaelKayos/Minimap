/**
 * Die Fenster der App (`windows/windows.ts`) mit dem Adapter für Electron
 * (`adapters/electron/windows.ts`) über einem nachgebauten `BrowserWindow`.
 */
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import { absolutePath } from '@src/shared/brands'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { asContents, asWindow, createFakeWindow, type FakeWindow } from '../../fake-window'
import { session } from '../../builders'
import { type Windows, environment, loaderFor, mayCloseShells } from './windows.testutil'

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

vi.mock('electron', async () => (await import('./windows.testutil')).electronModule(electron))
vi.mock('@src/main/page/page-health', () => ({ watchPageHealth: vi.fn() }))
const state = vi.hoisted(() => ({ windowStateOf: vi.fn(), rememberWindowState: vi.fn() }))
vi.mock('@src/main/windows/window-state-store', () => state)

let windows: Windows
/** Hat der Ablauf zum Beenden die Rückfrage hinter sich (`app/quit-flow.ts`)? */
let quitting = false
const load = loaderFor(electron, () => quitting)
const created = (): FakeWindow[] => electron.created as FakeWindow[]
/** Das Fake-Fenster zur Seite: Heraus gibt `windows.ts` nur Seiten (architecture/61). */
const windowOf = (page: { pageId: number }): FakeWindow =>
  created().find((window) => window.webContents.id === page.pageId)!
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

describe('Startseite und nach vorn holen', () => {
  it('zeigt die Startseite einmal und holt sie danach nach vorn', () => {
    windows.showStartWindow()
    windows.showStartWindow()
    expect(created()).toHaveLength(1)
    expect(electron.options[0]).toMatchObject({ title: 'Minimap' })
    expect(created()[0]!.focus).toHaveBeenCalledOnce()
    expect(registry().startPage()).toBe(asContents(created()[0]!.webContents))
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

  it('bringAppToFront ohne Fokus: das zuletzt benutzte Fenster, etwa aus dem Tray (app-rahmen/78)', () => {
    windows.showStartWindow()
    const first = openWindow(environment)
    const second = openWindow({ ...environment, path: absolutePath('/a/website'), name: 'website' })
    first.emit('focus')
    second.emit('focus')
    first.emit('focus')
    vi.clearAllMocks()
    windows.bringAppToFront()
    expect(first.focus).toHaveBeenCalledOnce()
    expect(second.focus).not.toHaveBeenCalled()
    first.emit('closed')
    first.destroy()
    windows.bringAppToFront()
    expect(second.focus).not.toHaveBeenCalled()
    expect(created()[0]!.focus).toHaveBeenCalledOnce()
  })

  it('focusPage holt das Fenster zu einer Seite nach vorn, nur nach ihrer id', () => {
    const window = openWindow(environment)
    registry().focusPage(window.webContents.id)
    expect(window.focus).toHaveBeenCalledOnce()
    registry().focusPage(createFakeWindow().webContents.id)
    expect(window.focus).toHaveBeenCalledOnce()
  })

  it('isAppPage: im Paket nur die Seite der App, über app:// statt file:// (security/06)', () => {
    const urls = ['app://minimap/index.html', 'file:///app/index.html', 'https://fremd.example/']
    expect(urls.map((url) => windows.isAppPage(url))).toEqual([true, false, false])
  })

  it('im Paket lädt die Seite über app://; das Schema ist vor „bereit“ als sicher gemeldet (security/06)', () => {
    windows.showStartWindow()
    expect(created()[0]!['loadURL' as never]).toHaveBeenCalledWith('app://minimap/index.html')
    // Mit dem Schema der Bündel von Nutzer-Erweiterungen, in einem Aufruf: Electron nimmt nur einen (erweiterungen/10).
    expect(electron.protocol.registerSchemesAsPrivileged).toHaveBeenCalledOnce()
    expect(electron.protocol.registerSchemesAsPrivileged).toHaveBeenCalledWith([
      { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } },
      {
        scheme: 'minimap-extension',
        privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
      }
    ])
    expect(electron.protocol.handle).toHaveBeenCalledWith('app', expect.any(Function))
  })
})

describe('Fenster-Register nach Seite (architecture/41, architecture/61)', () => {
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
    expect(registry().focusedPage()).toBe(asContents(window.webContents))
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
    expect(registry().pages()).toEqual([asContents(created()[0]!.webContents), asContents(two.webContents)])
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
