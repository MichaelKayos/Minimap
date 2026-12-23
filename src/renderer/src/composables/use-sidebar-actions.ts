import {
  pluginRibbonArea,
  type CoreRibbonArea,
  type PluginRibbonArea,
  type UserRibbonArea
} from '../../../shared/ribbon-areas'
import type { Session } from '../../../shared/session'
import type { SimplePage } from '../frame/pages'
import { isFullscreen } from '../frame/workspace-view'
import { useDragStore } from '../stores/drag'
import { useDrawerStore } from '../stores/drawer'
import { useNewSessionStore } from '../stores/new-session'
import { usePluginRegisterStore } from '../stores/plugin-register'
import { useRecentItemsStore } from '../stores/recent-items'
import { useSettingsPageStore } from '../stores/settings-page'
import { sectionFor, type SettingsTarget } from '../settings/settings-sections'
import { useSessionsStore } from '../stores/sessions'
import { useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import { useWorkflowBoardStore } from '../stores/workflow-board'
import { useWorkflowDialogsStore } from '../stores/workflow-dialogs'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { useWorkspaceLibraryStore } from '../stores/workspace-library'
import { useWorktreeGroupStore } from '../stores/worktree-group'
import { measureAfterPaint } from '../util/performance'
import { useItemDetail } from './use-item-detail'
import { useQuickStartHere } from './use-quick-start-here'
import type { SessionId } from '../../../shared/brands'
import type { PaneId } from '../../../shared/pane'

/**
 * Öffnet eine Session aus jeder Ansicht: im Vollbild wechselt die gemeinsame Leiste die
 * aktive Hälfte, sonst geht sie im Vollbild auf. Für „Gehe zu“.
 */
export function useOpenSession(): (session: Session) => void {
  const sessions = useSessionsStore()
  const terminals = useTerminalsStore()
  const mainView = useViewStore()

  async function switchTo(sessionId: SessionId): Promise<void> {
    const session = sessions.sessions?.find(({ id }) => id === sessionId)
    if (!session) return
    const startedAt = performance.now()
    await terminals.switchSession(session)
    measureAfterPaint('minimap.sessions.switch', startedAt)
  }

  return (session) => {
    if (isFullscreen(mainView)) void switchTo(session.id)
    else void terminals.openSession(session)
  }
}

/** Ein Bereich des Kerns mit Übersicht, dazu der Abschnitt Sessions im Workspace mit dem Raster „Alle Sessions“. */
type CoreOverviewArea = Exclude<CoreRibbonArea, 'explorer'> | 'sessions'
/** Dazu die Bereiche der Erweiterungen; ihre Übersicht ist ihre Seite (`page` in den Daten, erweiterungen/18). */
export type OverviewArea = CoreOverviewArea | PluginRibbonArea | UserRibbonArea

/** Nach einer Session oder Datei aus der Schublade geht der Fokus in den Arbeitsbereich. */
const intoWorkspace = { focusWorkspace: true }
/** „Alle Sessions“ und das Plus daneben: immer ins Raster, auch aus einem Board. */
const toGrid = [{ type: 'park' }, { type: 'grid' }] as const

/**
 * Was Seitenleiste und Bäume auslösen (app-rahmen/51): Sie rufen die Stores selbst,
 * statt Ereignisse an die Umgebung weiterzureichen. Im schmalen Fenster schließt
 * jede Aktion die Schublade.
 */
export function useSidebarActions() {
  const terminals = useTerminalsStore()
  const mainView = useViewStore()
  const workspace = useWorkspaceLibraryStore()
  const drawer = useDrawerStore()
  const drag = useDragStore()
  const navigation = useWorkflowNavigationStore()
  const board = useWorkflowBoardStore()
  const newSessions = useNewSessionStore()
  const workflowDialogs = useWorkflowDialogsStore()
  const recent = useRecentItemsStore()
  const quickStartHere = useQuickStartHere()
  const settingsPage = useSettingsPageStore()
  const { openSession: open, focus: focusItem } = useItemDetail()

  /** Ein Ticket aus dem Baum im Board, auch aus dem Vollbild. */
  function openTicket(path: string): void {
    navigation.openTicket(path)
    drawer.close()
  }

  /** „Features“ über dem Baum, wie „Gehe zu → Features“: Die Anordnung bleibt dahinter behalten. */
  function features(): void {
    drawer.close()
    drag.closePicker()
    navigation.showFeatures()
  }

  const actions = {
    open,
    openTicket,
    features,
    async workflows(create = false): Promise<boolean> {
      drawer.close()
      drag.closePicker()
      return mainView.navigate([{ type: 'park' }, create ? { type: 'workflows', create: true } : { type: 'workflows' }])
    },
    /**
     * Die Seite „Einstellungen“ aus dem Ribbon und „Gehe zu“ (app-rahmen/65, 84). Mit `target` zeigt sie diesen
     * Abschnitt; alte Gruppen-IDs der Aufrufer bilden auf Abschnitte ab (`sectionFor`). `filter` (Strg+, bzw. Cmd+,)
     * setzt den Fokus in den Filter, der zu sehen ist. Steht die Seite schon, ist der Wechsel kein neuer Schritt für
     * Zurück und Vor.
     */
    async settings(target?: SettingsTarget, options: { filter?: boolean } = {}): Promise<void> {
      drawer.close()
      drag.closePicker()
      if (options.filter) settingsPage.requestFilter()
      const shown =
        mainView.page === 'settings' ||
        (await mainView.navigate([{ type: 'park' }, { type: 'page', kind: 'settings' }]))
      if (!shown) settingsPage.takeFilter()
      else if (target) settingsPage.open(sectionFor(target))
    },
    /**
     * Eine Seite ohne Angaben aus einem Befehl, etwa „Systemmonitor“ aus dem Menü „Diagnose“ (systemmonitor/01); die
     * Anordnung bleibt dahinter behalten. Für die Befehle der Kern-Erweiterungen (erweiterungen/04).
     */
    openPage(kind: SimplePage): Promise<boolean> {
      drawer.close()
      drag.closePicker()
      return mainView.navigate([{ type: 'park' }, { type: 'page', kind }])
    },
    /**
     * Ein Bereich ohne Übersicht (Dateien) oder ein früherer (Worktrees, Sessions) aus dem Ribbon verlässt die Seite
     * Einstellungen (Entscheidung 28): zurück zur Anordnung, sonst ins Raster.
     */
    async leaveSettings(): Promise<boolean> {
      return mainView.page !== 'settings' || mainView.navigate([{ type: 'grid' }, { type: 'unpark' }])
    },
    /** „Daneben öffnen“ im Baum: rechts neben dem aktiven Feld; ohne Anordnung wie ein Klick. */
    openBeside(session: Session): void {
      if (!mainView.layout) return void open(session)
      terminals.openSessionBeside(session.id)
      drawer.close(intoWorkspace)
    },
    /** „Neue Session zum Ticket …“: das Ticket im Board und der Start wie dort mit Optionen. */
    newTicketSession(path: string): void {
      openTicket(path)
      board.requestStart(path, true)
    },
    /** „Neue Session hier starten“ an einem Feature übernimmt dessen Vorlage und Worktree. */
    newFeatureSession(id: string): void {
      drawer.close()
      void board.startBoardSession(id)
    },
    /** „Neue Session“ im leeren Baum: wie die Karte im Raster. */
    newSession(): void {
      drawer.close()
      if (!quickStartHere()) void newSessions.startNewSession()
    },
    /**
     * Ein Worktree oder, mit `null`, der Hauptordner aus dem Reiter „Worktrees“
     * (worktree-management/09, Q28, Q29): seine Sessions im Raster, auch aus dem
     * Vollbild; die Anordnung bleibt dahinter behalten.
     */
    async openWorktree(path: string | null): Promise<void> {
      drawer.close()
      drag.closePicker()
      await mainView.navigate([{ type: 'park' }, { type: 'worktree', path }])
    },
    /**
     * Der Worktree-Chip im Kopf einer Session (M15, Ticket 74): seine Ansicht und links die Gruppe
     * unter Arbeitsstände mit seiner Zeile im Fokus.
     */
    async showWorktree(path: string): Promise<void> {
      const shown = await mainView.navigate([{ type: 'park' }, { type: 'worktree', path }])
      drag.closePicker()
      if (shown) useWorktreeGroupStore().focusRow(path)
    },
    /**
     * Eine Datei aus dem Explorer ist in der Vorschau offen. Die Schublade schließt
     * und gibt den Fokus an den Hauptbereich; die feste Seitenleiste behält ihn im
     * Baum, damit Pfeile und Umschalt+Pfeil dort weiter wählen (dateien/24). Sie
     * zählt als zuletzt verwendet (suche/05).
     */
    openedFile(path: string): void {
      recent.note('file', path)
      drawer.close(intoWorkspace)
    },
    async workspace(): Promise<void> {
      drag.closePicker()
      if ((await workspace.openActive()).ok) await focusItem()
    },
    /** „Alle Sessions“ über dem Baum; der Fokus geht danach ins Raster. */
    async allSessions(): Promise<boolean> {
      const shown = await mainView.navigate([...toGrid])
      drawer.close(intoWorkspace)
      return shown
    },
    /**
     * Das Plus neben „Alle Sessions“: der Dialog „Neue Session“ über dem Raster, nie
     * über den Features. Aus einer Session, die man aus den Features geöffnet hat,
     * stünde sonst nach dem Vollbild das Feature Backlog darunter. Fragt eine Canvas
     * mit Änderungen und man bleibt, bleibt alles, wie es war.
     */
    async newSessionDialog(): Promise<void> {
      drawer.close()
      drag.closePicker()
      await mainView.navigate([...toGrid])
      if (!isFullscreen(mainView)) newSessions.openDialog()
    },
    /**
     * Ein Feld aus der Liste im Bereich Workspace (app-rahmen/70): Es wird aktiv, und
     * die Anordnung steht da, auch aus dem Raster oder einem Board.
     */
    async activatePane(pane: PaneId): Promise<void> {
      drag.closePicker()
      await mainView.navigate([{ type: 'unpark' }, { type: 'activate', pane }])
      drawer.close(intoWorkspace)
    },
    /** Ein Feature aus der Liste im Bereich Feature Backlog (app-rahmen/70): sein Board. */
    openFeature(id: string): void {
      drawer.close()
      drag.closePicker()
      navigation.showBoard(id)
    },
    /** Ein Workflow oder ein laufender Lauf aus der Seitenleiste (app-rahmen/71) auf der Seite Workflows. */
    async openWorkflowItem(target: { definition: string } | { run: string }): Promise<void> {
      drawer.close()
      drag.closePicker()
      await mainView.navigate([{ type: 'park' }, { type: 'workflows', ...target }])
    },
    /**
     * Ein Arbeitsstand im Editor oder, ohne `id`, die Übersicht der Arbeitsstände (M15, Ticket 53);
     * die Anordnung bleibt dahinter behalten.
     */
    async openWorkContext(id?: string): Promise<boolean> {
      drawer.close()
      drag.closePicker()
      return mainView.navigate([{ type: 'park' }, { type: 'workContext', id }])
    },
    /** Das Plus neben „Features“: dort „Neues Feature“; der Dialog gehört zur Feature-Ansicht. */
    newFeature(): void {
      features()
      workflowDialogs.openNewFeature()
    }
  }

  /**
   * Je Bereich mit Übersicht, wie sie sich im Hauptbereich öffnet: aus dem Ribbon und aus der
   * Kopfzeile. `false`: Die Navigation wurde verweigert (etwa eine Canvas mit Änderungen), der
   * Hauptbereich blieb. Der Workspace ohne gemerkte Anordnung zeigt trotzdem seine Liste.
   */
  const register = usePluginRegisterStore()
  const overviews: Record<CoreOverviewArea, () => Promise<boolean> | boolean> = {
    workspace: async () => {
      await actions.workspace()
      return true
    },
    sessions: () => actions.allSessions(),
    // Auch aus dem Vollbild; die Anordnung bleibt dahinter behalten und fragt nichts.
    features: () => {
      actions.features()
      return true
    },
    workflows: () => actions.workflows(),
    workContexts: () => actions.openWorkContext(),
    projectMap: () => actions.openPage('projectMap')
  }

  /** Die Übersicht eines Bereichs einer Erweiterung: ihre Seite (etwa die Inbox oder das Studio). */
  async function pluginOverview(area: string): Promise<boolean> {
    // Bei einer Nutzer-Erweiterung `<id>.<seite>` (erweiterungen/29); `MainPages.vue` zeigt sie als ihre Seite.
    const page = pluginRibbonArea(area, register.userAreas)?.page
    if (!page) return true
    drawer.close()
    drag.closePicker()
    return mainView.navigate([{ type: 'park' }, { type: 'page', kind: page as SimplePage }])
  }

  return {
    ...actions,
    overview: (area: OverviewArea) =>
      Object.hasOwn(overviews, area) ? overviews[area as CoreOverviewArea]() : pluginOverview(area)
  }
}
