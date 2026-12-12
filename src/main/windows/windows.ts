/**
 * Die Fenster der App: eines für die Startseite und eines je Umgebung.
 * `createWindows` legt sie im Zusammenbau an; was offen ist, gehört zu diesem Objekt.
 * Die nativen Fenster kommen über den Port `WindowHost` (`adapters/electron/windows.ts`).
 */
import type { AppFiles } from '../host'
import type { DialogHost } from '../ports/host-dialog'
import type { AppData } from '../ports/app-data'
import type { Logger } from '../ports/logger'
import { messages } from '../../shared/i18n/current'
import { watchPageHealth, type PageTrouble, type TroubleAnswer } from '../page/page-health'
import { environments as contract } from '../../shared/contract/environments'
import type { RecentEnvironment } from '../../shared/environment'
import { publish } from '../page/publish'
import type { AppLanguage } from '../i18n'
import { windowTitle } from './attention'
import { DEFAULT_SIZE, MIN_SIZE } from './window-state'
import { rememberWindowState, windowStateOf } from './window-state-store'
import type { Leave } from './leave'
import type { AbsolutePath } from '../../shared/brands'
import type { Disposable } from '../ports/disposable'
import type { Page } from '../ports/page'
import type { ScopeOf } from '../page/window-scope'
import type { OpenEnvironment, WindowRegistry } from '../ports/window-registry'
import { createAttention } from './attention-window'
import { createWindowTitles } from './window-title'
import type { AppWindow, Rectangle, WindowHost, WindowState, ZoomStep } from '../ports/app-windows'
import type { PlatformId } from '../ports/host-platform'

/** Was die Fenster von außen brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface WindowParts {
  /** Das System, für Symbol und Zeichen am Fenster. */
  host: PlatformId
  appFiles: Pick<AppFiles, 'info' | 'bundled' | 'logFolder'>
  appData: AppData
  language: Pick<AppLanguage, 'chosenLanguage'>
  dialog: Pick<DialogHost, 'message'>
  scopeOf: ScopeOf
  /** Die Rückfrage vor dem Schließen; ihren Zustand baut der Zusammenbau (`createLeave`). */
  leave: Pick<Leave, 'askToLeave'>
  /**
   * Nach der Frage nach ungespeicherten Änderungen: `true`, wenn das Fenster schließen darf,
   * obwohl in seinen Shells Programme laufen; ohne solche ohne Frage (terminal/44).
   */
  mayCloseShells(page: Page): Promise<boolean>
  /** Der Zusteller übersteht das Neuladen einer Seite, solange das Fenster offen bleibt. */
  onEnvironmentOpen?(root: AbsolutePath): Disposable
  log: Logger
  /** Die Arbeitsflächen der Bildschirme (`AppShell.workAreas`), für die gemerkte Lage. */
  workAreas(): Rectangle[]
  /**
   * Ob die App sich beendet. Dann fragen die Fenster nicht mehr, das tat die
   * Rückfrage mit derselben Frage (`quit.ts`). Der Zustand liegt im Ablauf
   * `app/quit-flow.ts`.
   */
  quitting(): boolean
}

export function createWindows(
  native: WindowHost,
  {
    host,
    appFiles,
    appData,
    language,
    dialog,
    scopeOf,
    leave,
    mayCloseShells,
    log,
    workAreas,
    quitting,
    onEnvironmentOpen
  }: WindowParts
) {
  // Titel und Zahl „braucht dich“ je Fenster gehören zu diesen Fenstern, nicht zum Modul.
  const titles = createWindowTitles()
  const { showAttention, showInboxAttention } = createAttention(titles)
  let startWindow: AppWindow | undefined
  /** Offene Umgebungs-Fenster, nach dem Pfad der Umgebung. */
  const environmentWindows = new Map<string, { window: AppWindow; environment: OpenEnvironment }>()

  /** Seiten, deren Shells schon gefragt sind, nach ihrer `id`: Das nächste Schließen fragt nicht noch einmal danach. */
  const shellsAsked = new Set<number>()

  /**
   * Schließt sich ein Umgebungs-Fenster, fragt es vorher bei ungespeicherten
   * Änderungen nach, danach bei Shells, in denen ein Programm läuft (terminal/44).
   * Bis es antwortet, bleibt das Fenster offen. „Abbrechen“ lässt es offen.
   * Ein Wechsel der Umgebung fragt nach den Shells schon vor dem Öffnen
   * (Entscheidung 18) und schließt dann mit `shellsAsked` (`closePage`).
   */
  function askBeforeClosing(window: AppWindow): void {
    let confirmed = false
    let asking = false
    window.on('close', (event) => {
      if (quitting() || confirmed) return
      event.preventDefault()
      // Gilt nur für dieses eine Schließen, auch wenn schon eine Frage aussteht; ein abgelehntes fragt beim nächsten Mal wieder.
      const skipShells = shellsAsked.delete(window.page.id)
      if (asking) return
      asking = true
      void leave
        .askToLeave(window.page, dialog, scopeOf)
        .then((allowed) => {
          if (!allowed || window.isDestroyed()) return
          return (skipShells ? Promise.resolve(true) : mayCloseShells(window.page)).then((shellsAllowed) => {
            if (!shellsAllowed || window.isDestroyed()) return
            confirmed = true
            window.close()
          })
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
  function createWindow(title: string, state: WindowState = { ...DEFAULT_SIZE, maximized: false }): AppWindow {
    const window = native.open({
      title,
      state,
      minimum: MIN_SIZE,
      language: language.chosenLanguage(),
      ...windowIcon()
    })
    // Titel und Fortschritt gelten nach der `id` der Seite; nach `closed` ist sie nicht mehr zu lesen.
    const pageId = window.page.id
    window.on('closed', () => titles.forgetTitle(pageId))
    // Nach einem Absturz, beim Hängen und wenn das Laden scheitert nicht leer stehen bleiben (A15, technik/182).
    watchPageHealth(
      window.page,
      (trouble) => askAboutPage(window.page, trouble),
      () => window.close(),
      log
    )
    return window
  }

  /** Die Rückfrage über dem Fenster: neu laden, oder schließen bzw. bei einer hängenden Seite warten. */
  async function askAboutPage(page: Page, trouble: PageTrouble): Promise<TroubleAnswer> {
    const text = messages().dialogs
    const { message, detail, reload, other, otherAnswer } =
      trouble === 'crashed'
        ? { ...text.crash, other: text.crash.close, otherAnswer: 'close' as const }
        : trouble === 'unresponsive'
          ? { ...text.unresponsive, other: text.unresponsive.wait, otherAnswer: 'wait' as const }
          : {
              ...text.loadFailed,
              detail: text.loadFailed.detail(appFiles.logFolder()),
              other: text.loadFailed.close,
              otherAnswer: 'close' as const
            }
    const answer = await dialog.message(page, {
      kind: 'error',
      message,
      detail,
      buttons: [reload, other],
      defaultId: 0,
      cancelId: 1
    })
    return answer === 0 ? 'reload' : otherAnswer
  }

  /** Nach einem zweiten Start: das zuletzt genutzte Fenster nach vorn, sonst die Startseite. */
  function bringAppToFront(): void {
    const window = native.focused() ?? native.all()[0]
    if (window) window.bringToFront()
    else showStartWindow()
  }

  function showStartWindow(): void {
    if (startWindow) return startWindow.bringToFront()
    const window = createWindow('Minimap')
    startWindow = window
    window.on('closed', () => {
      if (startWindow === window) startWindow = undefined
    })
  }

  /**
   * Öffnet das Fenster der Umgebung. Ist sie schon offen, kommt es nur nach vorn,
   * und `opened` ist `false`.
   */
  function showEnvironmentWindow(environment: OpenEnvironment): { page: Page; opened: boolean } {
    const open = environmentWindows.get(environment.path)
    if (open) {
      open.window.bringToFront()
      return { page: open.window.page, opened: false }
    }
    const state = windowStateOf(appData, environment.path, workAreas(), log)
    const window = createWindow(windowTitle(environment.name, 0), state)
    rememberWindowState(appData, environment.path, window, log)
    askBeforeClosing(window)
    environmentWindows.set(environment.path, { window, environment })
    const inbox = onEnvironmentOpen?.(environment.path)
    window.on('closed', () => {
      environmentWindows.delete(environment.path)
      inbox?.dispose()
    })
    return { page: window.page, opened: true }
  }

  /** Zoomt das Fenster der Seite aus dem Menü; die Fensterknöpfe aller Fenster gehen mit (app-rahmen/28). */
  function zoomPage(page: Pick<Page, 'id'>, step: ZoomStep): void {
    native.zoom(page, step)
  }

  /** Die Entwicklerwerkzeuge der Seite, aus dem Menü „Diagnose“ (technik/182). */
  function openDevTools(page: Pick<Page, 'id'>): void {
    native.openDevTools(page)
  }

  function updateStartWindow(environments: RecentEnvironment[]): void {
    if (startWindow) publish(startWindow.page, contract.recentChanged, environments)
  }

  /** Port `WindowRegistry` über die Fenster (technik/118). Heraus gehen nur Seiten. */
  const registry: WindowRegistry = {
    environmentOf(page) {
      for (const { window, environment } of environmentWindows.values()) {
        if (!window.isDestroyed() && window.page.id === page.id) return environment
      }
      return null
    },

    focusedPage() {
      return native.focused()?.page ?? null
    },

    focusPage(pageId) {
      native.ofPage({ id: pageId })?.bringToFront()
    },

    pages() {
      return native.all().map((window) => window.page)
    },

    environmentPages() {
      return [...environmentWindows.values()].map(({ window, environment }) => ({
        environment,
        page: window.page
      }))
    },

    startPage() {
      return startWindow?.page ?? null
    },

    closePage(pageId, { shellsAsked: asked = false } = {}) {
      const window = native.ofPage({ id: pageId })
      if (!window) return
      if (asked) shellsAsked.add(pageId)
      window.close()
    },

    setProgress(pageId, text) {
      const window = native.ofPage({ id: pageId })
      if (!window) return
      window.setBusy(text !== undefined)
      titles.setTitleProgress(pageId, window, text)
    },

    showInboxAttention(root, ids) {
      const current = environmentWindows.get(root)
      if (!current) return
      const { window, environment } = current
      showInboxAttention(host, window.page.id, window, environment.name, root, ids, {
        dock: (badge, bounce) => native.setDock(badge, bounce),
        log
      })
    },

    showAttention(pageId, name, sessions) {
      const window = native.ofPage({ id: pageId })
      if (window)
        showAttention(host, pageId, window, name, sessions, {
          dock: (badge, bounce) => native.setDock(badge, bounce),
          log
        })
    }
  }

  return {
    registry,
    isAppPage: (url: string) => native.isAppPage(url),
    /** Gehört der Absender einer Anfrage zu einem Fenster der App? Für `ipc/sender.ts`. */
    hasAppWindow: (page: Pick<Page, 'id'>) => native.ofPage(page) !== null,
    bringAppToFront,
    showStartWindow,
    showEnvironmentWindow,
    zoomPage,
    openDevTools,
    updateStartWindow
  }
}

/** Die Fenster, wie `createWindows` sie anlegt. */
export type AppWindows = ReturnType<typeof createWindows>
