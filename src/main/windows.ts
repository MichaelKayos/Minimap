/** Die Fenster der App: eines für die Startseite und eines je Umgebung. */
import { join } from 'node:path'
import { BrowserWindow, Menu, type BaseWindow } from 'electron'
import { appInfo, bundledFile } from './app-files'
import { appPageMatcher } from './app-page'
import { denyWindowOpen, mayNavigate } from './window-guards'
import { logError, logInfo } from './logger'
import { dialogHost } from './system-host'
import { messages } from '../shared/i18n/current'
import { watchPageHealth } from './page-health'
import { environments as contract } from '../shared/contract/environments'
import type { Environment, RecentEnvironment } from '../shared/environment'
import { LANGUAGE_ARGUMENT } from '../shared/i18n'
import { publish } from './ipc/publish'
import { chosenLanguage } from './language'
import { windowTitle } from './attention'
import { DEFAULT_SIZE, MIN_SIZE, type WindowState } from './window-state'
import { rememberWindowState, windowStateOf } from './window-state-store'
import { askToLeave } from './leave'
import type { Page } from './ports/page'
import { changeZoom, fitTitleBarOverlay, frameOptions, showAppMenu, type ZoomStep } from './title-bar'
import type { PlatformId } from './ports/host-platform'

let startWindow: BrowserWindow | undefined
/** Offene Umgebungs-Fenster, nach dem Pfad der Umgebung. */
const environmentWindows = new Map<string, { window: BrowserWindow; environment: Environment }>()

/** Das System, für den Rahmen der Fenster (app-rahmen/28). Setzt `compose` vor dem ersten Fenster. */
let host: PlatformId | undefined

export function setWindowHost(id: PlatformId): void {
  host = id
}

function windowHost(): PlatformId {
  if (!host) throw new Error('Fenster: Das System für den Rahmen ist nicht gesetzt.')
  return host
}

/** Die App beendet sich: Die Fenster fragen nicht mehr, das ist schon geschehen. */
let quitting = false

export function allowClosing(): void {
  quitting = true
}

/**
 * Schließt sich ein Umgebungs-Fenster, fragt es vorher bei ungespeicherten
 * Änderungen nach. Bis es antwortet, bleibt das Fenster offen. „Abbrechen“ lässt
 * es offen.
 */
function askBeforeClosing(window: BrowserWindow): void {
  let confirmed = false
  let asking = false
  window.on('close', (event) => {
    if (quitting || confirmed) return
    event.preventDefault()
    if (asking) return
    asking = true
    void askToLeave(window.webContents)
      .then((allowed) => {
        if (!allowed || window.isDestroyed()) return
        confirmed = true
        window.close()
      })
      .catch((error: unknown) => logError('Fenster schließen', error))
      .finally(() => (asking = false))
  })
}

/**
 * Beim Entwickeln läuft Minimap als `electron.exe`, und Taskleiste und Alt+Tab
 * zeigten das Symbol von Electron. Das Fenster bringt darum das von Minimap mit.
 * Im Paket trägt das Programm selbst das Symbol (electron-builder.yml); unter
 * macOS gilt das Symbol im Dock, nicht das des Fensters.
 */
function windowIcon(host: PlatformId): { icon?: string } {
  if (appInfo().packaged || host === 'darwin') return {}
  return { icon: bundledFile('build', 'icon.png') }
}

/** Ohne `state` in Standardgröße mitten auf dem Bildschirm. */
function createWindow(title: string, state: WindowState = { ...DEFAULT_SIZE, maximized: false }): BrowserWindow {
  const frameHost = windowHost()
  const window = new BrowserWindow({
    title,
    // Keine Titelleiste und keine Menüleiste des Systems: Die Titelzeile zeichnet die Seite (ADR 0012).
    ...frameOptions(frameHost),
    ...windowIcon(frameHost),
    width: state.width,
    height: state.height,
    // Ohne Lage stellt Electron das Fenster in die Mitte.
    ...(state.x !== undefined && state.y !== undefined ? { x: state.x, y: state.y } : {}),
    minWidth: MIN_SIZE.width,
    minHeight: MIN_SIZE.height,
    // Gleiche Farbe wie in der Oberfläche, damit beim Öffnen nichts weiß aufblitzt.
    backgroundColor: '#111419',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs'),
      // Die Standardwerte von Electron, ausdrücklich: Die Oberfläche kommt nur
      // über die Brücke im Preload an den Hauptprozess.
      sandbox: true,
      contextIsolation: true,
      nodeIntegration: false,
      // So kennt die Seite ihre Sprache schon beim ersten Bild.
      additionalArguments: [`${LANGUAGE_ARGUMENT}${chosenLanguage()}`]
    }
  })
  // Sonst ersetzt der <title> der Seite den Namen der Umgebung.
  window.on('page-title-updated', (event) => event.preventDefault())
  // Nie weg von der App, etwa über eine abgelegte Datei oder einen Link aus
  // einer Vorschau. Neu laden darf die Seite sich selbst.
  window.webContents.on('will-navigate', (event) => {
    if (!mayNavigate(event.url, window.webContents.getURL())) event.preventDefault()
  })
  // Der Zoom gilt je Ursprung und überlebt das Neuladen: Die Fensterknöpfe passen sich nach jedem Laden an.
  window.webContents.on('did-finish-load', () => fitTitleBarOverlay(frameHost, window))
  if (state.maximized) window.maximize()
  // Nach einem Absturz der Oberfläche nicht leer stehen bleiben (A15).
  watchPageHealth(
    window.webContents,
    async () => {
      const text = messages().dialogs.crash
      const answer = await dialogHost().message(window.webContents, {
        kind: 'error',
        message: text.message,
        detail: text.detail,
        buttons: [text.reload, text.close],
        defaultId: 0,
        cancelId: 1
      })
      return answer === 0 ? 'reload' : 'close'
    },
    () => window.close(),
    { error: logError, info: logInfo }
  )
  // Ein Fenster der App öffnet nie ein weiteres; Links gehen über `app.openExternal` (A2).
  window.webContents.setWindowOpenHandler(denyWindowOpen)

  const devServerUrl = appDevServerUrl()
  if (devServerUrl) {
    window.loadURL(devServerUrl).catch((error: unknown) => logError('Fenster laden', error))
  } else {
    window.loadFile(APP_INDEX).catch((error: unknown) => logError('Fenster laden', error))
  }
  return window
}

/** Die Seite der App im Paket. */
const APP_INDEX = join(import.meta.dirname, '../renderer/index.html')

/** Beim Entwickeln lädt die App ihre Seite vom Dev-Server. */
function appDevServerUrl(): string | undefined {
  return appInfo().packaged ? undefined : process.env['ELECTRON_RENDERER_URL'] || undefined
}

let appPage: ((url: string) => boolean) | undefined

/** Zeigt dieser Rahmen die Seite der App? Andere Seiten dürfen nichts anfragen (A12). */
export function isAppPage(url: string): boolean {
  appPage ??= appPageMatcher(APP_INDEX, appDevServerUrl())
  return appPage(url)
}

function bringToFront(window: BrowserWindow): void {
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
}

/**
 * Ein Fenster, wie Menüs, Dialoge und Fortschritt es brauchen. Wer es von hier
 * bekommt, kennt nur `BaseWindow`, nicht `BrowserWindow` und seine Seite.
 */
type WindowRef = BaseWindow

/** Das offene Fenster der Seite, gefunden über ihre `id`. */
function windowOf(page: Pick<Page, 'id'>): BrowserWindow | undefined {
  return BrowserWindow.getAllWindows().find((open) => !open.isDestroyed() && open.webContents.id === page.id)
}

/** Die Seiten aller offenen Fenster, für `broadcast` (`ipc/publish.ts`). */
export function appPages(): Page[] {
  return BrowserWindow.getAllWindows().filter((window) => !window.isDestroyed()).map((window) => window.webContents)
}

/** Die offenen Fenster, etwa für den Fortschritt beim Beenden. */
export function openWindows(): WindowRef[] {
  return BrowserWindow.getAllWindows().filter((window) => !window.isDestroyed())
}

/** Nach einem zweiten Start: das zuletzt genutzte Fenster nach vorn, sonst die Startseite. */
export function bringAppToFront(): void {
  const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows().find((open) => !open.isDestroyed())
  if (window) bringToFront(window)
  else showStartWindow()
}

/** Die Seite im Fenster mit dem Fokus. `null`: Kein Fenster der App hat ihn. */
export function focusedPage(): Page | null {
  return BrowserWindow.getFocusedWindow()?.webContents ?? null
}

/** Das Fenster der Seite nach vorn. */
export function focusPage(page: Pick<Page, 'id'>): void {
  const window = windowOf(page)
  if (window) bringToFront(window)
}

/** Das Fenster der Seite, etwa als Eltern eines Dialogs. `null`: Seite oder Fenster sind weg. */
export function windowRefOf(page: Page): WindowRef | null {
  return page.isDestroyed() ? null : windowOf(page) ?? null
}

/** Die Seite eines Fensters, etwa aus dem Klick in ein Menü. `null`: kein Fenster der App. */
export function pageOfWindow(window: WindowRef | null | undefined): Page | null {
  if (!window) return null
  return BrowserWindow.getAllWindows().find((open) => !open.isDestroyed() && open.id === window.id)?.webContents ?? null
}

export function showStartWindow(): void {
  if (startWindow) return bringToFront(startWindow)
  startWindow = createWindow('Minimap')
  startWindow.on('closed', () => (startWindow = undefined))
}

/**
 * Öffnet das Fenster der Umgebung. Ist sie schon offen, kommt es nur nach vorn,
 * und `opened` ist `false`.
 */
export function showEnvironmentWindow(environment: Environment): {
  window: WindowRef
  page: Page
  opened: boolean
} {
  const open = environmentWindows.get(environment.path)
  if (open) {
    bringToFront(open.window)
    return { window: open.window, page: open.window.webContents, opened: false }
  }
  const window = createWindow(windowTitle(environment.name, 0), windowStateOf(environment.path))
  rememberWindowState(environment.path, window)
  askBeforeClosing(window)
  environmentWindows.set(environment.path, { window, environment })
  window.on('closed', () => environmentWindows.delete(environment.path))
  return { window, page: window.webContents, opened: true }
}

/**
 * Öffnet das App-Menü als Popup im Fenster der Seite, an einer Stelle der Seite
 * in CSS-Pixeln: ☰ in der Titelzeile oder Alt allein (app-rahmen/28).
 */
export function showAppMenuOn(host: PlatformId, page: Pick<Page, 'id'>, point: { x: number; y: number }): void {
  showAppMenu<BrowserWindow>(host, Menu.getApplicationMenu(), windowOf(page) ?? null, point)
}

/** Zoomt das Fenster aus dem Menü; die Fensterknöpfe aller Fenster gehen mit (app-rahmen/28). */
export function zoomWindow(window: WindowRef | undefined, step: ZoomStep): void {
  if (window instanceof BrowserWindow) changeZoom(windowHost(), window, step, BrowserWindow.getAllWindows())
}

/** Die Umgebung, die die Seite zeigt. `null`: die Startseite oder kein Fenster der App. */
export function environmentOf(page: Pick<Page, 'id'>): Environment | null {
  for (const { window, environment } of environmentWindows.values()) {
    if (!window.isDestroyed() && window.webContents.id === page.id) return environment
  }
  return null
}

/** Die Seiten der offenen Umgebungs-Fenster, mit ihrer Umgebung. */
export function environmentPages(): { environment: Environment; page: Page }[] {
  return [...environmentWindows.values()].map(({ window, environment }) => ({
    environment,
    page: window.webContents
  }))
}

/** `undefined`, wenn das Fenster mit der Startseite nicht offen ist. */
export function startPage(): Page | undefined {
  return startWindow?.webContents
}

export function updateStartWindow(environments: RecentEnvironment[]): void {
  if (startWindow) publish(startWindow.webContents, contract.recentChanged, environments)
}

