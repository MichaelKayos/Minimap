/**
 * Port `WindowHost` mit `BrowserWindow` von Electron (technik/169). Jedes Fenster
 * bekommt hier seinen Rahmen, den Schutz vor Navigation und neuen Fenstern und
 * seine Seite; was die App mit ihren Fenstern tut, entscheidet `windows/windows.ts`.
 */
import { join } from 'node:path'
import { app, BrowserWindow, type BaseWindow } from 'electron'
import { LANGUAGE_ARGUMENT } from '../../../shared/i18n'
import type { AppWindow, WindowHost } from '../../ports/app-windows'
import type { PlatformId } from '../../ports/host-platform'
import type { Logger } from '../../ports/logger'
import type { Page } from '../../ports/page'
import { appPageMatcher } from './app-page'
import { dotImage } from './attention-dot'
import { denyWindowOpen, mayNavigate } from './page-guards'
import { changeZoom, fitTitleBarOverlay, frameOptions } from './title-bar'

/**
 * Die Seite der App im Paket. Der Pfad gilt relativ zum Bündel (out/main), nicht zu
 * dieser Quelldatei: Electron Vite bündelt den Hauptprozess in eine Datei
 * (tests/lint/pfade-im-buendel.test.ts).
 */
const APP_INDEX = join(import.meta.dirname, '../renderer/index.html')

/** Das offene Fenster der Seite, gefunden über ihre `id`. */
export function browserWindowOf(page: Pick<Page, 'id'>): BrowserWindow | undefined {
  return BrowserWindow.getAllWindows().find((open) => !open.isDestroyed() && open.webContents.id === page.id)
}

/**
 * Das Fenster der Seite, als Eltern eines Dialogs (`dialog.ts`). `null`: Seite
 * oder Fenster sind weg.
 */
export function windowOfPage(page: Page): BaseWindow | null {
  return page.isDestroyed() ? null : (browserWindowOf(page) ?? null)
}

/** Die Seite eines Fensters, etwa aus dem Klick in ein Menü. `null`: kein Fenster der App. */
export function pageOfWindow(window: BaseWindow | null | undefined): Page | null {
  if (!window) return null
  return BrowserWindow.getAllWindows().find((open) => !open.isDestroyed() && open.id === window.id)?.webContents ?? null
}

/** Je `BrowserWindow` ein Objekt des Ports, damit dasselbe Fenster dasselbe Objekt bleibt. */
const wrapped = new WeakMap<BrowserWindow, AppWindow>()

function appWindowOf(window: BrowserWindow): AppWindow {
  let found = wrapped.get(window)
  if (!found) {
    found = wrap(window)
    wrapped.set(window, found)
  }
  return found
}

function wrap(window: BrowserWindow): AppWindow {
  return {
    page: window.webContents,
    isDestroyed: () => window.isDestroyed(),
    isFocused: () => window.isFocused(),
    getTitle: () => window.getTitle(),
    setTitle: (title) => window.setTitle(title),
    bringToFront() {
      if (window.isMinimized()) window.restore()
      window.show()
      window.focus()
    },
    close: () => window.close(),
    setBusy(busy) {
      if (busy) window.setProgressBar(2, { mode: 'indeterminate' })
      else window.setProgressBar(-1)
    },
    flashFrame: (flag) => window.flashFrame(flag),
    setAttentionDot(description) {
      if (description === null) window.setOverlayIcon(null, '')
      else window.setOverlayIcon(dotImage(), description)
    },
    getNormalBounds: () => window.getNormalBounds(),
    isMaximized: () => window.isMaximized(),
    on(event: 'close' | 'closed' | 'focus', listener: (event: { preventDefault(): void }) => void) {
      // Die Überladungen von `on` kennen nur je ein Ereignis; der Emitter nimmt jedes.
      const emitter: NodeJS.EventEmitter = window
      emitter.on(event, listener)
    }
  }
}

/** Was die Fenster vom System wissen müssen. */
interface WindowHostOptions {
  /** Der Rahmen hängt vom System ab (app-rahmen/28). */
  host: PlatformId
  /** Im Paket lädt die Seite aus der Datei, beim Entwickeln vom Dev-Server. */
  packaged: boolean
  log: Pick<Logger, 'error'>
}

export function electronWindowHost({ host, packaged, log }: WindowHostOptions): WindowHost {
  /** Beim Entwickeln lädt die App ihre Seite vom Dev-Server. */
  const devServerUrl = packaged ? undefined : process.env['ELECTRON_RENDERER_URL'] || undefined

  return {
    open({ title, state, minimum, language, icon }) {
      const window = new BrowserWindow({
        title,
        // Keine Titelleiste und keine Menüleiste des Systems: Die Titelzeile zeichnet die Seite (ADR 0012).
        ...frameOptions(host),
        ...(icon ? { icon } : {}),
        width: state.width,
        height: state.height,
        // Ohne Lage stellt Electron das Fenster in die Mitte.
        ...(state.x !== undefined && state.y !== undefined ? { x: state.x, y: state.y } : {}),
        minWidth: minimum.width,
        minHeight: minimum.height,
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
          additionalArguments: [`${LANGUAGE_ARGUMENT}${language}`]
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
      window.webContents.on('did-finish-load', () => fitTitleBarOverlay(host, window))
      if (state.maximized) window.maximize()
      // Ein Fenster der App öffnet nie ein weiteres; Links gehen über `app.openExternal` (A2).
      window.webContents.setWindowOpenHandler(denyWindowOpen)
      const loaded = devServerUrl ? window.loadURL(devServerUrl) : window.loadFile(APP_INDEX)
      loaded.catch((error: unknown) => log.error('Fenster laden', error))
      return appWindowOf(window)
    },

    all: () =>
      BrowserWindow.getAllWindows()
        .filter((window) => !window.isDestroyed())
        .map(appWindowOf),

    focused() {
      const window = BrowserWindow.getFocusedWindow()
      return window ? appWindowOf(window) : null
    },

    ofPage(page) {
      const window = browserWindowOf(page)
      return window ? appWindowOf(window) : null
    },

    isAppPage: appPageMatcher(APP_INDEX, devServerUrl),

    zoom(page, step) {
      const window = browserWindowOf(page)
      if (window) changeZoom(host, window, step, BrowserWindow.getAllWindows())
    },

    setDock(badge, bounce) {
      if (!app.dock) return
      if (bounce) app.dock.bounce('informational')
      app.dock.setBadge(badge)
    }
  }
}
