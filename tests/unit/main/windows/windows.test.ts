/**
 * Die Fenster der App (`windows/windows.ts`) mit dem Adapter für Electron
 * (`adapters/electron/windows.ts`) über einem nachgebauten `BrowserWindow`.
 */
import type { OpenEnvironment } from '@src/main/ports/window-registry'
import { absolutePath } from '@src/shared/brands'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { asContents, createFakeWindow, type FakeWindow } from '../../fake-window'
import { watchPageHealth } from '@src/main/page/page-health'
import { recordingEvents } from '@tests/fakes/event-sink'
import {
  type Windows,
  appData,
  chosenLanguage,
  dialog,
  environment,
  loaderFor,
  log,
  mayCloseShells,
  workAreas
} from './windows.testutil'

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
  chosenLanguage.mockReturnValue('de')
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
      expect.objectContaining({ page: asContents(window.webContents) }),
      log
    )
  })

  it('meldet environment.opened beim neuen Fenster und environment.closed beim Schließen, nicht beim Hervorholen (erweiterungen/14)', async () => {
    const events = recordingEvents()
    windows = await load('win32', undefined, events)

    const window = openWindow(environment)
    windows.showEnvironmentWindow(environment)
    window.emit('closed')

    expect(events.events.map(({ name, payload }) => [name, payload])).toEqual([
      ['environment.opened', { environment: environment.path }],
      ['environment.closed', { environment: environment.path }]
    ])
  })

  // Früher E2E (alter Fall 09-diagnose-und-menue, „schaltet ohne Neustart auf Englisch“), nach unten gezogen mit testing/54.
  it('öffnet ein neues Fenster in der Sprache, die gerade gewählt ist: die Seite kennt sie vom ersten Bild an', () => {
    windows.showEnvironmentWindow(environment)
    chosenLanguage.mockReturnValue('en')
    windows.showEnvironmentWindow({ path: absolutePath('/a/polarstern'), name: 'polarstern' })
    const languages = electron.options.map(
      (options) => (options as { webPreferences: { additionalArguments: string[] } }).webPreferences.additionalArguments
    )
    expect(languages).toEqual([['--minimap-language=de'], ['--minimap-language=en']])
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

  it('löst beim Schließen nur das Umgebungsabonnement des Fensters', async () => {
    const dispose = vi.fn()
    const observe = vi.fn(() => ({ dispose }))
    windows = await load('win32', observe)
    const window = openWindow(environment)
    openWindow(environment)
    expect(observe).toHaveBeenCalledOnce()
    window.emit('closed')
    expect(dispose).toHaveBeenCalledOnce()
  })

  it('schreibt Öffnen und Schließen als Zeile `info`, nur mit der Nummer der Seite, ohne Pfad und Name (architecture/120)', () => {
    const window = openWindow(environment)
    window.emit('closed')
    windows.showStartWindow()

    const lines = log.info.mock.calls.filter(([operation]) => String(operation).startsWith('window.'))
    expect(lines).toEqual([
      ['window.open', { window: window.webContents.id, kind: 'environment' }],
      ['window.close', { window: window.webContents.id }],
      ['window.open', { window: expect.any(Number), kind: 'start' }]
    ])
    expect(JSON.stringify(lines)).not.toContain(environment.name)
    expect(JSON.stringify(lines)).not.toContain(environment.path)
  })

  it('nimmt die Umgebung nach dem Schließen heraus; ein neues Öffnen baut ein neues Fenster', () => {
    const window = openWindow(environment)
    expect(registry().environmentOf(asContents(window.webContents))).toEqual(environment)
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
    ).toEqual([asContents(one.webContents), asContents(two.webContents)])
  })

  it('lässt den Titel der Seite den Namen nicht ersetzen', () => {
    const window = openWindow(environment)
    const title = { preventDefault: vi.fn() }
    window.emit('page-title-updated', title)
    expect(title.preventDefault).toHaveBeenCalled()
  })

  it('scheitert das Laden, zeigt das Fenster eine Meldung mit dem Ordner der Protokolle (security/07)', async () => {
    const actual = await vi.importActual<typeof import('@src/main/page/page-health')>('@src/main/page/page-health')
    vi.mocked(watchPageHealth).mockImplementationOnce(actual.watchPageHealth)
    dialog.message.mockResolvedValue(0)
    const window = openWindow(environment)
    window.webContents.emit('did-fail-load', {}, -6, 'ERR_FILE_NOT_FOUND', 'app://minimap/index.html', true)
    await vi.waitFor(() => expect(window.webContents.reload).toHaveBeenCalledOnce())
    expect(dialog.message).toHaveBeenCalledWith(asContents(window.webContents), {
      kind: 'error',
      message: 'Die Ansicht ließ sich nicht laden',
      detail: expect.stringContaining('C:/Users/x/AppData/Roaming/Minimap/logs'),
      buttons: ['Neu laden', 'Fenster schließen'],
      defaultId: 0,
      cancelId: 1
    })
    expect(log.error).toHaveBeenCalledWith('Oberfläche laden', expect.any(Error))
  })

  it('fragt bei einer hängenden Seite „Neu laden“ oder „Warten“ (security/07)', async () => {
    const window = openWindow(environment)
    const ask = vi.mocked(watchPageHealth).mock.calls[0]![1]
    dialog.message.mockResolvedValue(1)
    await expect(ask('unresponsive')).resolves.toBe('wait')
    expect(dialog.message).toHaveBeenLastCalledWith(
      asContents(window.webContents),
      expect.objectContaining({ message: 'Die Ansicht reagiert nicht', buttons: ['Neu laden', 'Warten'] })
    )
    await expect(ask('crashed')).resolves.toBe('close')
    dialog.message.mockResolvedValue(0)
    await expect(ask('crashed')).resolves.toBe('reload')
  })

  it('öffnet die Entwicklerwerkzeuge der Seite aus dem Menü „Diagnose“ (security/07)', () => {
    const window = openWindow(environment)
    windows.openDevTools(asContents(window.webContents))
    expect(window.webContents.openDevTools).toHaveBeenCalledOnce()
    windows.openDevTools({ pageId: -1 })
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
