/** Die Fenster der App: eines für die Startseite und eines je Umgebung. */
import { join } from 'node:path'
import { app, BrowserWindow, shell, type WebContents } from 'electron'
import { appPageMatcher } from './app-page'
import { LINKS_PER_WINDOW, mayNavigate, openOutside } from './window-guards'
import { rateLimit } from './rate-limit'
import { logError, logInfo } from './logger'
import { showMessage } from './message-box'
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
import { fitTitleBarOverlay, frameOptions } from './title-bar'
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
  if (app.isPackaged || host === 'darwin') return {}
  return { icon: join(app.getAppPath(), 'build', 'icon.png') }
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
      const answer = await showMessage(window, {
        type: 'error',
        message: text.message,
        detail: text.detail,
        buttons: [text.reload, text.close],
        defaultId: 0,
        cancelId: 1,
        noLink: true
      })
      return answer === 0 ? 'reload' : 'close'
    },
    () => window.close(),
    { error: logError, info: logInfo }
  )
  // Links aus Terminal und Vorschau öffnet der Browser, nie ein Fenster der App.
  // Nur http und https, ohne Zugangsdaten (A2).
  const links = rateLimit(LINKS_PER_WINDOW.limit, LINKS_PER_WINDOW.windowMs)
  window.webContents.setWindowOpenHandler(({ url }) =>
    openOutside(url, (address) => void shell.openExternal(address), () => links.take(Date.now()).allowed)
  )

  const devServerUrl = appDevServerUrl()
  if (devServerUrl) {
    window.loadURL(devServerUrl)
  } else {
    window.loadFile(APP_INDEX)
  }
  return window
}

/** Die Seite der App im Paket. */
const APP_INDEX = join(import.meta.dirname, '../renderer/index.html')

/** Beim Entwickeln lädt die App ihre Seite vom Dev-Server. */
function appDevServerUrl(): string | undefined {
  return app.isPackaged ? undefined : process.env['ELECTRON_RENDERER_URL'] || undefined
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

/** Nach einem zweiten Start: das zuletzt genutzte Fenster nach vorn, sonst die Startseite. */
export function bringAppToFront(): void {
  const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows().find((open) => !open.isDestroyed())
  if (window) bringToFront(window)
  else showStartWindow()
}

export function focusWindowOf(contents: WebContents): void {
  const window = BrowserWindow.fromWebContents(contents)
  if (window) bringToFront(window)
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
  window: BrowserWindow
  opened: boolean
} {
  const open = environmentWindows.get(environment.path)
  if (open) {
    bringToFront(open.window)
    return { window: open.window, opened: false }
  }
  const window = createWindow(windowTitle(environment.name, 0), windowStateOf(environment.path))
  rememberWindowState(environment.path, window)
  askBeforeClosing(window)
  environmentWindows.set(environment.path, { window, environment })
  window.on('closed', () => environmentWindows.delete(environment.path))
  return { window, opened: true }
}

export function environmentOf(contents: WebContents): Environment | null {
  for (const { window, environment } of environmentWindows.values()) {
    if (window.webContents === contents) return environment
  }
  return null
}

export function environmentWindowContents(): { environment: Environment; contents: WebContents }[] {
  return [...environmentWindows.values()].map(({ window, environment }) => ({
    environment,
    contents: window.webContents
  }))
}

/** `undefined`, wenn das Fenster mit der Startseite nicht offen ist. */
export function startWindowContents(): WebContents | undefined {
  return startWindow?.webContents
}

export function updateStartWindow(environments: RecentEnvironment[]): void {
  if (startWindow) publish(startWindow.webContents, contract.recentChanged, environments)
}
