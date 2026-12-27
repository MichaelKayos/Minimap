/**
 * Die Fenster der App: eines für die Startseite und eines je Umgebung.
 * `createWindows` legt sie im Zusammenbau an; was offen ist, gehört zu diesem Objekt.
 * Die nativen Fenster kommen über den Port `WindowHost` (`adapters/electron/windows.ts`).
 */
import type { EventSink } from '../ports/event-sink'
import type { AppFiles } from '../host'
import type { DialogHost } from '../ports/host-dialog'
import type { WindowProfile } from '../ports/window-profile'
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
import type { WindowConnection } from '../ports/connection'
import { createSteering, createViews } from '../view'
import type { ScopeOf } from '../page/connection-scope'
import type { CloseAgreement, OpenEnvironment, WindowRegistry } from '../ports/window-registry'
import { createAttention } from './attention-window'
import { createWindowTitles } from './window-title'
import type { AppWindow, Rectangle, WindowHost, WindowState, ZoomStep } from '../ports/app-windows'
import type { PlatformId } from '../ports/host-platform'
import { createCloseHides, type CloseHidesParts } from './close-hides'

/** Was die Fenster von außen brauchen. Kommt aus dem Zusammenbau (`app/compose.ts`). */
export interface WindowParts {
  /** Das System, für Symbol und Zeichen am Fenster. */
  host: PlatformId
  appFiles: Pick<AppFiles, 'info' | 'bundled' | 'logFolder'>
  bounds: WindowProfile['bounds']
  language: Pick<AppLanguage, 'chosenLanguage'>
  dialog: Pick<DialogHost, 'message'>
  scopeOf: ScopeOf
  /** Die Rückfrage vor dem Schließen; ihren Zustand baut der Zusammenbau (`createLeave`). */
  leave: Pick<Leave, 'askToLeave' | 'closed' | 'stillAllowed'>
  /** Fragt nach laufenden Shells und Aufträgen (terminal/44). */
  mayCloseShells(page: WindowConnection): Promise<CloseAgreement | false>
  /** Der Zusteller übersteht das Neuladen einer Seite, solange das Fenster offen bleibt. */
  onEnvironmentOpen?(root: AbsolutePath): Disposable
  /** Hier entstehen `environment.opened` und `environment.closed` (erweiterungen/14). */
  events?: Pick<EventSink, 'publish'> | undefined
  log: Logger
  /** Die Arbeitsflächen der Bildschirme (`AppShell.workAreas`), für die gemerkte Lage. */
  workAreas(): Rectangle[]
  /**
   * Ob die App sich beendet. Dann fragen die Fenster nicht mehr, das tat die
   * Rückfrage mit derselben Frage (`quit.ts`). Der Zustand liegt im Ablauf
   * `app/quit-flow.ts`.
   */
  quitting(): boolean
  /**
   * Ob Schließen das Fenster verbirgt (ADR 0025, app-rahmen/79): mit Tray, dazu
   * mit der Einstellung „in den Tray“ (Ticket 80); ohne Tray nie (Ticket 81).
   */
  hidesOnClose: CloseHidesParts['hidesOnClose']
  /** Ob der Hinweis beim ersten Verbergen schon kam; gemerkt in den Einstellungen. */
  closeHint: CloseHidesParts['closeHint']
}

export function createWindows(
  native: WindowHost,
  {
    host,
    appFiles,
    bounds,
    language,
    dialog,
    scopeOf,
    leave,
    mayCloseShells,
    log,
    workAreas,
    quitting,
    onEnvironmentOpen,
    events,
    hidesOnClose,
    closeHint
  }: WindowParts
) {
  // Titel und Zahl „braucht dich“ je Fenster gehören zu diesen Fenstern, nicht zum Modul.
  const titles = createWindowTitles()
  const { showAttention, showPluginAttention } = createAttention(titles)
  let startWindow: AppWindow | undefined
  /** Das Fenster, das zuletzt den Fokus hatte; der Tray der App zeigt es (app-rahmen/78). */
  let lastUsed: AppWindow | undefined
  /** Offene Umgebungs-Fenster, nach dem Pfad der Umgebung. */
  const environmentWindows = new Map<string, { window: AppWindow; environment: OpenEnvironment }>()

  const closeHides = createCloseHides({ hidesOnClose, quitting, closeHint, menuBar: host === 'darwin' })

  /** Beim Wechsel schon eingeholte Zustimmung, nur für das nächste Schließen. */
  const permissions = new Map<number, CloseAgreement>()

  /**
   * Schließt sich ein Umgebungs-Fenster, fragt es vorher bei ungespeicherten
   * Änderungen nach, danach bei Shells, in denen ein Programm läuft (terminal/44).
   * Bis es antwortet, bleibt das Fenster offen. „Abbrechen“ lässt es offen.
   * Ein Wechsel der Umgebung fragt nach den Shells schon vor dem Öffnen
   * (Entscheidung 18) und übergibt die Zustimmung an `closePage`. Verbirgt
   * Schließen das Fenster (`close-hides.ts`), fragt es nicht: Die Fragen kommen beim Beenden.
   */
  function askBeforeClosing(window: AppWindow, root: AbsolutePath): void {
    const connection = window.page.id
    let confirmed = false
    let asking = false
    window.on('closed', () => leave.closed(connection, confirmed || quitting() ? root : undefined))

    /** Das Fenster ist weg, oder ein späterer Wechsel hat die Frage überholt. */
    const overtaken = (transition: symbol) => window.isDestroyed() || !leave.stillAllowed(window.page, transition)

    /** Die Shells: schon zugestimmt, sonst fragen und die laufenden Programme anhalten. */
    async function shellsAllowed(prior: CloseAgreement | undefined, transition: symbol): Promise<boolean> {
      const permission = prior ?? (await mayCloseShells(window.page))
      if (!permission || overtaken(transition)) return false
      return permission === true || !('stop' in permission) || (await permission.stop()) !== false
    }

    async function closeIfAllowed(prior: CloseAgreement | undefined) {
      const agreed = typeof prior === 'object' && 'transition' in prior ? prior.transition : undefined
      const transition = agreed ?? Symbol()
      if (!agreed && !(await leave.askToLeave(window.page, dialog, scopeOf, transition))) return
      if (window.isDestroyed()) return
      if (!(await shellsAllowed(prior, transition)) || overtaken(transition)) return
      confirmed = true
      window.close()
    }
    window.on('close', (event) => {
      if (quitting() || confirmed || closeHides.hides(window)) return
      event.preventDefault()
      // Gilt nur für dieses eine Schließen, auch wenn schon eine Frage aussteht; ein abgelehntes fragt beim nächsten Mal wieder.
      const prior = permissions.get(window.page.pageId)
      permissions.delete(window.page.pageId)
      if (asking) return
      asking = true
      void closeIfAllowed(prior)
        .catch((error: unknown) => log.error('Fenster schließen', error))
        .finally(() => {
          asking = false
          if (!confirmed) closeHides.keepOpen(window)
        })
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

  /**
   * Ohne `state` in Standardgröße mitten auf dem Bildschirm. Öffnen und Schließen
   * stehen als Zeile `info` im Protokoll, nur mit der Nummer der Seite (architecture/120).
   */
  function createWindow(
    kind: 'start' | 'environment',
    title: string,
    state: WindowState = { ...DEFAULT_SIZE, maximized: false }
  ): AppWindow {
    const window = native.open({
      title,
      state,
      minimum: MIN_SIZE,
      language: language.chosenLanguage(),
      ...windowIcon()
    })
    // Zuerst: Verbirgt Schließen das Fenster, fragt danach niemand mehr (app-rahmen/79).
    closeHides.watch(window)
    // Titel und Fortschritt gelten nach der Nummer der Seite; nach `closed` ist sie nicht mehr zu lesen.
    const pageId = window.page.pageId
    log.info('window.open', { window: pageId, kind })
    window.on('closed', () => {
      titles.forgetTitle(pageId)
      log.info('window.close', { window: pageId })
    })
    window.on('focus', () => {
      lastUsed = window
      // Die Ansicht merkt sich das zuletzt fokussierte Fenster je Umgebung (agenten-zugriff/05).
      views.focused(window.page)
    })
    window.on('closed', () => {
      if (lastUsed === window) lastUsed = undefined
    })
    // Nach einem Absturz, beim Hängen und wenn das Laden scheitert nicht leer stehen bleiben (A15, security/07).
    watchPageHealth(
      window.page,
      (trouble) => {
        // Eine Rückfrage zu einem verborgenen Fenster soll man sehen.
        if (!window.isVisible()) window.bringToFront()
        return askAboutPage(window.page, trouble)
      },
      () => closeHides.closeForReal(window),
      log
    )
    return window
  }

  /** Die Rückfrage über dem Fenster: neu laden, oder schließen bzw. bei einer hängenden Seite warten. */
  async function askAboutPage(page: WindowConnection, trouble: PageTrouble): Promise<TroubleAnswer> {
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

  /** Nach einem zweiten Start und aus dem Tray: das zuletzt genutzte Fenster nach vorn, sonst die Startseite. */
  function bringAppToFront(): void {
    const window = native.focused() ?? (lastUsed?.isDestroyed() === false ? lastUsed : native.all()[0])
    if (window) window.bringToFront()
    else showStartWindow()
  }

  function showStartWindow(): void {
    if (startWindow) return startWindow.bringToFront()
    const window = createWindow('start', 'Minimap')
    startWindow = window
    window.on('closed', () => {
      if (startWindow === window) startWindow = undefined
    })
  }

  /**
   * Öffnet das Fenster der Umgebung. Ist sie schon offen, kommt es nur nach vorn,
   * und `opened` ist `false`.
   */
  function showEnvironmentWindow(environment: OpenEnvironment): { page: WindowConnection; opened: boolean } {
    const open = environmentWindows.get(environment.path)
    if (open) {
      open.window.bringToFront()
      return { page: open.window.page, opened: false }
    }
    const state = windowStateOf(bounds, environment.path, workAreas(), log)
    const window = createWindow('environment', windowTitle(environment.name, 0), state)
    rememberWindowState(bounds, environment.path, window, log)
    askBeforeClosing(window, environment.path)
    environmentWindows.set(environment.path, { window, environment })
    const inbox = onEnvironmentOpen?.(environment.path)
    events?.publish('environment.opened', { environment: environment.path })
    window.on('closed', () => {
      environmentWindows.delete(environment.path)
      inbox?.dispose()
      events?.publish('environment.closed', { environment: environment.path })
    })
    return { page: window.page, opened: true }
  }

  /** Zoomt das Fenster der Seite aus dem Menü; die Fensterknöpfe aller Fenster gehen mit (app-rahmen/28). */
  function zoomPage(page: Pick<WindowConnection, 'pageId'>, step: ZoomStep): void {
    native.zoom(page, step)
  }

  /**
   * „Fenster schließen“ aus dem Menü und Mod+W am letzten Tab (app-rahmen/98): derselbe Weg wie das ✕ des Fensters,
   * also verbergen oder nach Rückfrage schließen (`window.on('close')`, ADR 0025).
   */
  function closeWindow(page: Pick<WindowConnection, 'pageId'>): void {
    native.ofPage(page)?.close()
  }

  /** Die Entwicklerwerkzeuge der Seite, aus dem Menü „Diagnose“ (security/07). */
  function openDevTools(page: Pick<WindowConnection, 'pageId'>): void {
    native.openDevTools(page)
  }

  function updateStartWindow(environments: RecentEnvironment[]): void {
    if (startWindow) publish(startWindow.page, contract.recentChanged, environments)
  }

  /** Port `WindowRegistry` über die Fenster (architecture/61). Heraus gehen nur Seiten. */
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
      native.ofPage({ pageId })?.bringToFront()
    },

    pageShown(pageId) {
      const window = native.ofPage({ pageId })
      return window !== null && window.isVisible() && !window.isMinimized()
    },

    reportView(page, report) {
      views.changed(page, report)
    },

    answerSteering(page, answer) {
      steering.steered(page, answer)
    },

    windowPresence(pageId) {
      const window = native.ofPage({ pageId })
      if (!window) return null
      return { visible: window.isVisible(), minimized: window.isMinimized(), focused: window.isFocused() }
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

    closePage(pageId, permission) {
      const window = native.ofPage({ pageId })
      if (!window) return
      if (permission) permissions.set(pageId, permission)
      closeHides.closeForReal(window)
    },

    setProgress(pageId, text) {
      const window = native.ofPage({ pageId })
      if (!window) return
      window.setBusy(text !== undefined)
      titles.setTitleProgress(pageId, window, text)
    },

    showPluginAttention(root, ids) {
      const current = environmentWindows.get(root)
      if (!current) return
      const { window, environment } = current
      showPluginAttention(host, window.page.pageId, window, environment.name, root, ids, {
        dock: (badge, bounce) => native.setDock(badge, bounce),
        log
      })
    },

    showAttention(pageId, name, sessions) {
      const window = native.ofPage({ pageId })
      if (window)
        showAttention(host, pageId, window, name, sessions, {
          dock: (badge, bounce) => native.setDock(badge, bounce),
          log
        })
    }
  }

  // Was jedes Fenster zeigt, für die Agenten-API (agenten-zugriff/05); der Stand endet mit dem Fensterbereich.
  const views = createViews({ registry, scopeOf })
  // Der Weg zurück: eine Aktion des Steuerns an ein Fenster (agenten-zugriff/10).
  const steering = createSteering({ registry, scopeOf })

  return {
    registry,
    views,
    steering,
    isAppPage: (url: string) => native.isAppPage(url),
    /** Gehört der Absender einer Anfrage zu einem Fenster der App? Für `ipc/sender.ts`. */
    hasAppWindow: (page: Pick<WindowConnection, 'pageId'>) => native.ofPage(page) !== null,
    bringAppToFront,
    /** Verbirgt Schließen gerade das Fenster? Sonst beendet das letzte die App wie bisher. */
    hidesOnClose,
    /** Ist ein Fenster der App sichtbar? Ohne verbirgt Schließen nur noch (`activate` unter macOS). */
    hasVisibleWindow: () => native.all().some((window) => window.isVisible()),
    showStartWindow,
    showEnvironmentWindow,
    zoomPage,
    closeWindow,
    openDevTools,
    updateStartWindow
  }
}

/** Die Fenster, wie `createWindows` sie anlegt. */
export type AppWindows = ReturnType<typeof createWindows>
