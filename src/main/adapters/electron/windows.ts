/**
 * Port `WindowHost` mit `BrowserWindow` von Electron (architecture/93). Jedes Fenster
 * bekommt hier seinen Rahmen und seine Seite; was die App mit ihren Fenstern tut,
 * entscheidet `windows/windows.ts`. Den Schutz vor Navigation und neuen Fenstern
 * bekommt jede Seite an einer Stelle (`page/page-guards.ts`, security/07).
 */
import { join } from 'node:path'
import { pathToFileURL } from 'node:url'
import { app, BrowserWindow, net, protocol, type BaseWindow } from 'electron'
import { EXTENSION_SCHEME } from '../../../shared/extension-api/hosting'
import { LANGUAGE_ARGUMENT } from '../../../shared/i18n'
import { readEnv } from '../../../shared/env-catalog'
import type { AppWindow, WindowHost } from '../../ports/app-windows'
import type { PlatformId } from '../../ports/host-platform'
import type { Logger } from '../../ports/logger'
import type { WindowConnection } from '../../ports/connection'
import { pathPlatform } from '../platform'
import { appPageMatcher } from './app-page'
import { APP_CONTENT_SECURITY_POLICY, APP_PAGE_URL, APP_SCHEME, appFileOf } from './app-protocol'
import { dotImage } from './attention-dot'
import { pageOf } from './window-connection'
import { loadPage } from './window-load'
import { changeZoom, fitTitleBarOverlay, frameOptions } from './title-bar'

/**
 * Der Ordner der Oberfläche im Paket. Der Pfad gilt relativ zum Bündel (out/main), nicht zu
 * dieser Quelldatei: Electron Vite bündelt den Hauptprozess in eine Datei
 * (tests/lint/pfade-im-buendel.test.ts).
 */
const APP_ROOT = join(import.meta.dirname, '../renderer')

/**
 * Liefert die Dateien der Oberfläche über `app://` aus (security/06), mit der CSP
 * als Kopfzeile. Was nicht im Ordner der Oberfläche liegt, gibt es nicht (404).
 */
async function serveAppFile(request: Request): Promise<Response> {
  const file = appFileOf(request.url, APP_ROOT, pathPlatform)
  // Eine Datei, die es nicht gibt, lässt `net.fetch` scheitern: auch das ist 404.
  const found = file ? await net.fetch(pathToFileURL(file).href).catch(() => null) : null
  if (!found) return new Response(null, { status: 404 })
  const headers = new Headers(found.headers)
  headers.set('Content-Security-Policy', APP_CONTENT_SECURITY_POLICY)
  return new Response(found.body, { status: found.status, headers })
}

/** Das offene Fenster der Seite, gefunden über ihre Nummer. */
export function browserWindowOf(page: Pick<WindowConnection, 'pageId'>): BrowserWindow | undefined {
  return BrowserWindow.getAllWindows().find((open) => !open.isDestroyed() && open.webContents.id === page.pageId)
}

/**
 * Das Fenster der Seite, als Eltern eines Dialogs (`dialog.ts`). `null`: Seite
 * oder Fenster sind weg.
 */
export function windowOfPage(page: WindowConnection): BaseWindow | null {
  return page.isClosed() ? null : (browserWindowOf(page) ?? null)
}

/** Die Seite eines Fensters, etwa aus dem Klick in ein Menü. `null`: kein Fenster der App. */
export function pageOfWindow(window: BaseWindow | null | undefined): WindowConnection | null {
  if (!window) return null
  const found = BrowserWindow.getAllWindows().find((open) => !open.isDestroyed() && open.id === window.id)
  return found ? pageOf(found.webContents) : null
}

/** Nur im E2E-Bau: Fenster im Hintergrund öffnen, ohne unter macOS den Fokus des Nutzers zu nehmen. */
const backgroundForTest = (): boolean =>
  import.meta.env.MINIMAP_E2E_SEAMS === 'on' && readEnv(process.env).values.MINIMAP_E2E_BACKGROUND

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
    page: pageOf(window.webContents),
    isDestroyed: () => window.isDestroyed(),
    isFocused: () => window.isFocused(),
    getTitle: () => window.getTitle(),
    setTitle: (title) => window.setTitle(title),
    bringToFront() {
      if (window.isMinimized()) window.restore()
      if (backgroundForTest()) {
        window.showInactive()
        return
      }
      window.show()
      window.focus()
    },
    close: () => window.close(),
    hide() {
      // Unter macOS bliebe vom Vollbild sonst ein schwarzer Raum: erst verlassen, dann verbergen.
      if (!window.isFullScreen()) return window.hide()
      window.once('leave-full-screen', () => window.hide())
      window.setFullScreen(false)
    },
    isVisible: () => window.isVisible(),
    isMinimized: () => window.isMinimized(),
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
  headless?: boolean
  /** Der Rahmen hängt vom System ab (app-rahmen/28). */
  host: PlatformId
  /** Im Paket lädt die Seite über `app://`, beim Entwickeln vom Dev-Server. */
  packaged: boolean
  log: Pick<Logger, 'error'>
}

export function electronWindowHost({ headless, host, packaged, log }: WindowHostOptions): WindowHost {
  /** Beim Entwickeln lädt die App ihre Seite vom Dev-Server. */
  const devServerUrl = packaged ? undefined : process.env['ELECTRON_RENDERER_URL'] || undefined
  // Vor „bereit“ und nur einmal: Erst als sicher und standard gemeldet, gilt `'self'` der CSP für
  // `app://minimap` und `fetch` geht dorthin. Ausgeliefert wird ab dem ersten Fenster. Die Bündel der
  // Nutzer-Erweiterungen laden als Module aus `minimap-extension:` (erweiterungen/10), mit CORS.
  if (!headless)
    protocol.registerSchemesAsPrivileged([
      ...(devServerUrl
        ? []
        : [{ scheme: APP_SCHEME, privileges: { standard: true, secure: true, supportFetchAPI: true } }]),
      {
        scheme: EXTENSION_SCHEME,
        privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true }
      }
    ])
  let serving = Boolean(devServerUrl)

  return {
    open({ title, state, minimum, language, icon }) {
      const background = backgroundForTest()
      const window = new BrowserWindow({
        title,
        show: !background,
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
          // Die Rechtschreibprüfung von Chromium unterstreicht Code und Befehle und lädt Wörterbücher nach.
          spellcheck: false,
          // Verborgen (Tray, minimiert) verarbeitet xterm die Ausgabe weiter und bestätigt sie; gebremst hielte die
          // Flusskontrolle die PTY an, und ein Agent stünde (app-rahmen/79, terminal/78). Damit bleibt die Seite für
          // die Page Visibility API sichtbar: Was nur im sichtbaren Fenster laufen soll, fragt `windowShown`.
          backgroundThrottling: false,
          // So kennt die Seite ihre Sprache schon beim ersten Bild.
          additionalArguments: [`${LANGUAGE_ARGUMENT}${language}`]
        }
      })
      if (background) window.showInactive()
      // Sonst ersetzt der <title> der Seite den Namen der Umgebung.
      window.on('page-title-updated', (event) => event.preventDefault())
      // Der Zoom gilt je Ursprung und überlebt das Neuladen: Die Fensterknöpfe passen sich nach jedem Laden an.
      window.webContents.on('did-finish-load', () => fitTitleBarOverlay(host, window))
      if (state.maximized) window.maximize()
      if (!serving) {
        protocol.handle(APP_SCHEME, serveAppFile)
        serving = true
      }
      loadPage(window, devServerUrl ?? APP_PAGE_URL, log)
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

    isAppPage: appPageMatcher(devServerUrl),

    zoom(page, step) {
      const window = browserWindowOf(page)
      if (window) changeZoom(host, window, step, BrowserWindow.getAllWindows())
    },

    openDevTools(page) {
      browserWindowOf(page)?.webContents.openDevTools()
    },

    setDock(badge, bounce) {
      if (!app.dock) return
      if (bounce) app.dock.bounce('informational')
      app.dock.setBadge(badge)
    }
  }
}
