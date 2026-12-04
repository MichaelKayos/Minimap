/** Die Fenster der App: eines für die Startseite und eines je Umgebung. */
import { join } from 'node:path'
import { app, BrowserWindow, shell, type WebContents } from 'electron'
import { channels } from '../shared/channels'
import type { Environment, RecentEnvironment } from '../shared/environment'
import { askToLeave } from './leave'

let startWindow: BrowserWindow | undefined
/** Offene Umgebungs-Fenster, nach dem Pfad der Umgebung. */
const environmentWindows = new Map<string, { window: BrowserWindow; environment: Environment }>()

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

function createWindow(title: string): BrowserWindow {
  const window = new BrowserWindow({
    title,
    width: 1200,
    height: 800,
    // Gleiche Farbe wie in der Oberfläche, damit beim Öffnen nichts weiß aufblitzt.
    backgroundColor: '#111419',
    webPreferences: {
      preload: join(import.meta.dirname, '../preload/index.cjs')
    }
  })
  // Sonst ersetzt der <title> der Seite den Namen der Umgebung.
  window.on('page-title-updated', (event) => event.preventDefault())
  // Nie weg von der App, etwa über eine abgelegte Datei oder einen Link aus
  // einer Vorschau. Neu laden darf die Seite sich selbst.
  window.webContents.on('will-navigate', (event) => {
    if (event.url !== window.webContents.getURL()) event.preventDefault()
  })
  // Links aus Terminal und Vorschau öffnet der Browser, nie ein Fenster der App.
  window.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) void shell.openExternal(url)
    return { action: 'deny' }
  })

  const devServerUrl = process.env['ELECTRON_RENDERER_URL']
  if (!app.isPackaged && devServerUrl) {
    window.loadURL(devServerUrl)
  } else {
    window.loadFile(join(import.meta.dirname, '../renderer/index.html'))
  }
  return window
}

function bringToFront(window: BrowserWindow): void {
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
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
  const window = createWindow(environment.name)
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
  startWindow?.webContents.send(channels.recentEnvironmentsChanged, environments)
}
