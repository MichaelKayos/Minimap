/**
 * Die Fenster der App: eines für die Startseite und eines je Umgebung.
 * `createWindows` legt sie im Zusammenbau an; was offen ist, gehört zu diesem Objekt.
 */
import { join } from 'node:path'
import { BrowserWindow, Menu, webFrameMain, type BaseWindow, type WebContents } from 'electron'
import type { AppFiles } from '../host/app-files'
import { appPageMatcher } from './app-page'
import { denyWindowOpen, mayNavigate } from './window-guards'
import type { DialogHost } from '../ports/host-dialog'
import type { AppData } from '../ports/app-data'
import type { Logger } from '../ports/logger'
import { messages } from '../../shared/i18n/current'
import { watchPageHealth } from '../page/page-health'
import { environments as contract } from '../../shared/contract/environments'
import type { Environment, RecentEnvironment } from '../../shared/environment'
import { publish } from '../page/publish'
import { LANGUAGE_ARGUMENT } from '../../shared/i18n'
import type { AppLanguage } from '../i18n/language'
import { windowTitle } from './attention'
import { DEFAULT_SIZE, MIN_SIZE, type WindowState } from './window-state'
import { rememberWindowState, windowStateOf } from './window-state-store'
import { askToLeave } from '../quit/leave'
import type { Page } from '../ports/page'
import type { ScopeOf } from '../page/window-scope'
import type { WindowRegistry } from '../ports/window-registry'
import { showAttention } from './attention-window'
import { forgetTitle, setTitleProgress } from './window-title'
import { changeZoom, fitTitleBarOverlay, frameOptions, showAppMenu, type ZoomStep } from './title-bar'
import type { PlatformId } from '../ports/host-platform'
import { guardPreviewFrames } from '../explorer/preview-frame-guard'
import type { PreviewTickets } from '../explorer/preview-tickets'

/**
 * Die Seite der App im Paket. Der Pfad gilt relativ zum Bündel (out/main), nicht zu
 * dieser Quelldatei: Electron Vite bündelt den Hauptprozess in eine Datei
 * (tests/lint/pfade-im-buendel.test.ts).
 */
const APP_INDEX = join(import.meta.dirname, '../renderer/index.html')

function bringToFront(window: BrowserWindow): void {
  if (window.isMinimized()) window.restore()
  window.show()
  window.focus()
}

/** Das offene Fenster der Seite, gefunden über ihre `id`. */
function windowOf(page: Pick<Page, 'id'>): BrowserWindow | undefined {
  return BrowserWindow.getAllWindows().find((open) => !open.isDestroyed() && open.webContents.id === page.id)
}

/**
 * Das Fenster der Seite, als Eltern eines Dialogs (`adapters/electron/dialog.ts`).
 * `null`: Seite oder Fenster sind weg. Nur für Electron; alle anderen kennen
 * Seiten über das Register.
 */
export function windowOfPage(page: Page): BaseWindow | null {
  return page.isDestroyed() ? null : windowOf(page) ?? null
}

/** Gehört der Absender einer Anfrage zu einem Fenster? Für `ipc/sender.ts`. */
export function hasAppWindow(contents: WebContents): boolean {
  return BrowserWindow.fromWebContents(contents) !== null
}

/** Die Seite eines Fensters, etwa aus dem Klick in ein Menü. `null`: kein Fenster der App. */
export function pageOfWindow(window: BaseWindow | null | undefined): Page | null {
  if (!window) return null
  return BrowserWindow.getAllWindows().find((open) => !open.isDestroyed() && open.id === window.id)?.webContents ?? null
}

/** Zeigt ein Menü als Popup im Fenster der Seite. Ist es zu, geschieht nichts. */
export function popupMenuOn(page: Pick<Page, 'id'>, menu: Menu): void {
  const window = windowOf(page)
  if (window) menu.popup({ window })
}

/**
 * Öffnet das App-Menü als Popup im Fenster der Seite, an einer Stelle der Seite
 * in CSS-Pixeln: ☰ in der Titelzeile oder Alt allein (app-rahmen/28).
 */
export function showAppMenuOn(host: PlatformId, page: Pick<Page, 'id'>, point: { x: number; y: number }): void {
  showAppMenu<BrowserWindow>(host, Menu.getApplicationMenu(), windowOf(page) ?? null, point)
}

/** Was die Fenster von außen brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
interface WindowParts {
  /** Das System, für den Rahmen der Fenster (app-rahmen/28). */
  host: PlatformId
  appFiles: Pick<AppFiles, 'info' | 'bundled'>
  appData: AppData
  language: Pick<AppLanguage, 'chosenLanguage'>
  dialog: Pick<DialogHost, 'message'>
  scopeOf: ScopeOf
  log: Logger
  /** Die Tickets der HTML-Vorschau: Ein Rahmen darf nur zu einem gültigen (html-vorschau 4.3). */
  previewTickets: Pick<PreviewTickets, 'targetOf' | 'isCurrent'>
  /**
   * Ob die App sich beendet. Dann fragen die Fenster nicht mehr, das tat die
   * Rückfrage mit derselben Frage (`quit.ts`). Der Zustand liegt im Ablauf
   * `app/quit-flow.ts`.
   */
  quitting(): boolean
}

export function createWindows({ host, appFiles, appData, language, dialog, scopeOf, log, previewTickets, quitting }: WindowParts) {
  let startWindow: BrowserWindow | undefined
  /** Offene Umgebungs-Fenster, nach dem Pfad der Umgebung. */
  const environmentWindows = new Map<string, { window: BrowserWindow; environment: Environment }>()

  /**
   * Schließt sich ein Umgebungs-Fenster, fragt es vorher bei ungespeicherten
   * Änderungen nach. Bis es antwortet, bleibt das Fenster offen. „Abbrechen“ lässt
   * es offen.
   */
  function askBeforeClosing(window: BrowserWindow): void {
    let confirmed = false
    let asking = false
    window.on('close', (event) => {
      if (quitting() || confirmed) return
      event.preventDefault()
      if (asking) return
      asking = true
      void askToLeave(window.webContents, dialog, scopeOf)
        .then((allowed) => {
          if (!allowed || window.isDestroyed()) return
          confirmed = true
          window.close()
        })
        .catch((error: unknown) => log.error('Fenster schließen', error))
        .finally(() => (asking = false))
    })
  }

  /**
   * Beim Entwickeln läuft Minimap als `electron.exe`, und Taskleiste und Alt+Tab
   * zeigten das Symbol von Electron. Das Fenster bringt darum das von Minimap mit.
   * Im Paket trägt das Programm selbst das Symbol (electron-builder.yml); unter
   * macOS gilt das Symbol im Dock, nicht das des Fensters.
   */
  function windowIcon(): { icon?: string } {
    if (appFiles.info().packaged || host === 'darwin') return {}
    return { icon: appFiles.bundled('build', 'icon.png') }
  }

  /** Ohne `state` in Standardgröße mitten auf dem Bildschirm. */
  function createWindow(title: string, state: WindowState = { ...DEFAULT_SIZE, maximized: false }): BrowserWindow {
    const window = new BrowserWindow({
      title,
      // Keine Titelleiste und keine Menüleiste des Systems: Die Titelzeile zeichnet die Seite (ADR 0012).
      ...frameOptions(host),
      ...windowIcon(),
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
        additionalArguments: [`${LANGUAGE_ARGUMENT}${language.chosenLanguage()}`]
      }
    })
    // Sonst ersetzt der <title> der Seite den Namen der Umgebung.
    window.on('page-title-updated', (event) => event.preventDefault())
    // Titel und Fortschritt gelten nach der `id` der Seite; nach `closed` ist sie nicht mehr zu lesen.
    const pageId = window.webContents.id
    window.on('closed', () => forgetTitle(pageId))
    // Nie weg von der App, etwa über eine abgelegte Datei oder einen Link aus
    // einer Vorschau. Neu laden darf die Seite sich selbst.
    window.webContents.on('will-navigate', (event) => {
      if (!mayNavigate(event.url, window.webContents.getURL())) event.preventDefault()
    })
    // Ein Rahmen in der Seite, etwa die gerenderte HTML-Vorschau, kommt nur zur
    // Adresse eines gültigen Tickets. Ein Link nach außen wird zur Anfrage an die
    // Oberfläche; geöffnet wird nichts (html-vorschau 4.3).
    guardPreviewFrames(window.webContents, previewTickets, {
      frameOf: (processId, routingId) => webFrameMain.fromId(processId, routingId),
      log
    })
    // Der Zoom gilt je Ursprung und überlebt das Neuladen: Die Fensterknöpfe passen sich nach jedem Laden an.
    window.webContents.on('did-finish-load', () => fitTitleBarOverlay(host, window))
    if (state.maximized) window.maximize()
    // Nach einem Absturz der Oberfläche nicht leer stehen bleiben (A15).
    watchPageHealth(
      window.webContents,
      async () => {
        const text = messages().dialogs.crash
        const answer = await dialog.message(window.webContents, {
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
      log
    )
    // Ein Fenster der App öffnet nie ein weiteres; Links gehen über `app.openExternal` (A2).
    window.webContents.setWindowOpenHandler(denyWindowOpen)

    const devServerUrl = appDevServerUrl()
    if (devServerUrl) {
      window.loadURL(devServerUrl).catch((error: unknown) => log.error('Fenster laden', error))
    } else {
      window.loadFile(APP_INDEX).catch((error: unknown) => log.error('Fenster laden', error))
    }
    return window
  }

  /** Beim Entwickeln lädt die App ihre Seite vom Dev-Server. */
  function appDevServerUrl(): string | undefined {
    return appFiles.info().packaged ? undefined : process.env['ELECTRON_RENDERER_URL'] || undefined
  }

  /** Zeigt dieser Rahmen die Seite der App? Andere Seiten dürfen nichts anfragen (A12). */
  const isAppPage = appPageMatcher(APP_INDEX, appDevServerUrl())

  /** Nach einem zweiten Start: das zuletzt genutzte Fenster nach vorn, sonst die Startseite. */
  function bringAppToFront(): void {
    const window = BrowserWindow.getFocusedWindow() ?? BrowserWindow.getAllWindows().find((open) => !open.isDestroyed())
    if (window) bringToFront(window)
    else showStartWindow()
  }

  function showStartWindow(): void {
    if (startWindow) return bringToFront(startWindow)
    startWindow = createWindow('Minimap')
    startWindow.on('closed', () => (startWindow = undefined))
  }

  /**
   * Öffnet das Fenster der Umgebung. Ist sie schon offen, kommt es nur nach vorn,
   * und `opened` ist `false`.
   */
  function showEnvironmentWindow(environment: Environment): { page: Page; opened: boolean } {
    const open = environmentWindows.get(environment.path)
    if (open) {
      bringToFront(open.window)
      return { page: open.window.webContents, opened: false }
    }
    const window = createWindow(windowTitle(environment.name, 0), windowStateOf(appData, environment.path, log))
    rememberWindowState(appData, environment.path, window, log)
    askBeforeClosing(window)
    environmentWindows.set(environment.path, { window, environment })
    window.on('closed', () => environmentWindows.delete(environment.path))
    return { page: window.webContents, opened: true }
  }

  /** Zoomt das Fenster der Seite aus dem Menü; die Fensterknöpfe aller Fenster gehen mit (app-rahmen/28). */
  function zoomPage(page: Pick<Page, 'id'>, step: ZoomStep): void {
    const window = windowOf(page)
    if (window) changeZoom(host, window, step, BrowserWindow.getAllWindows())
  }

  function updateStartWindow(environments: RecentEnvironment[]): void {
    if (startWindow) publish(startWindow.webContents, contract.recentChanged, environments)
  }

  /** Port `WindowRegistry` über die Fenster von Electron (technik/118). Heraus gehen nur Seiten. */
  const registry: WindowRegistry = {
    environmentOf(page) {
      for (const { window, environment } of environmentWindows.values()) {
        if (!window.isDestroyed() && window.webContents.id === page.id) return environment
      }
      return null
    },

    focusedPage() {
      return BrowserWindow.getFocusedWindow()?.webContents ?? null
    },

    focusPage(pageId) {
      const window = windowOf({ id: pageId })
      if (window) bringToFront(window)
    },

    pages() {
      return BrowserWindow.getAllWindows().filter((window) => !window.isDestroyed()).map((window) => window.webContents)
    },

    environmentPages() {
      return [...environmentWindows.values()].map(({ window, environment }) => ({ environment, page: window.webContents }))
    },

    startPage() {
      return startWindow?.webContents ?? null
    },

    closePage(pageId) {
      windowOf({ id: pageId })?.close()
    },

    setProgress(pageId, text) {
      const window = windowOf({ id: pageId })
      if (!window) return
      if (text === undefined) window.setProgressBar(-1)
      else window.setProgressBar(2, { mode: 'indeterminate' })
      setTitleProgress(pageId, window, text)
    },

    showAttention(pageId, name, sessions) {
      const window = windowOf({ id: pageId })
      if (window) showAttention(host, pageId, window, name, sessions, log)
    }
  }

  return {
    registry,
    isAppPage,
    bringAppToFront,
    showStartWindow,
    showEnvironmentWindow,
    zoomPage,
    updateStartWindow
  }
}

/** Die Fenster, wie `createWindows` sie anlegt. */
export type AppWindows = ReturnType<typeof createWindows>
