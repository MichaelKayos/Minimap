import type { RibbonArea } from '../../../shared/ribbon-areas'
import type { Session } from '../../../shared/session'
import { isFullscreen } from '../frame/workspace-view'
import { useDragStore } from '../stores/drag'
import { useDrawerStore } from '../stores/drawer'
import { useInboxAttentionStore } from '../stores/inbox-attention'
import { useInboxChatOpenStore } from '../stores/inbox-chat-open'
import { useNewSessionStore } from '../stores/new-session'
import { useRecentItemsStore } from '../stores/recent-items'
import { useSettingsPageStore } from '../stores/settings-page'
import type { SettingsGroup } from '../settings/settings-groups'
import { useSessionsStore } from '../stores/sessions'
import { useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import { useWorkflowBoardStore } from '../stores/workflow-board'
import { useWorkflowDialogsStore } from '../stores/workflow-dialogs'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { useWorkspaceLibraryStore } from '../stores/workspace-library'
import { measureAfterPaint } from '../util/performance'
import { useItemDetail } from './use-item-detail'
import { useQuickStartHere } from './use-quick-start-here'
import type { SessionId } from '../../../shared/brands'
import type { PaneId } from '../../../shared/pane'
import type { InboxAttentionItem } from '../../../shared/agent-inbox/questions'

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

/** Ein Bereich mit Übersicht, dazu der Abschnitt Sessions im Workspace mit dem Raster „Alle Sessions“. */
export type OverviewArea = Exclude<RibbonArea, 'explorer' | 'worktrees'> | 'sessions'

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
  const attention = useInboxAttentionStore()
  const chatOpen = useInboxChatOpenStore()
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
    dashboard(): void {
      drawer.close()
      drag.closePicker()
      void mainView.navigate([{ type: 'park' }, { type: 'page', kind: 'dashboard' }])
    },
    async workflows(create = false): Promise<boolean> {
      drawer.close()
      drag.closePicker()
      return mainView.navigate([{ type: 'park' }, create ? { type: 'workflows', create: true } : { type: 'workflows' }])
    },
    async inbox(): Promise<boolean> {
      drawer.close()
      drag.closePicker()
      return mainView.navigate([{ type: 'park' }, { type: 'page', kind: 'inbox' }])
    },
    /** Die Seite des Studios, etwa über „Gehe zu → Studio“ (app-rahmen/64). */
    async studio(): Promise<boolean> {
      drawer.close()
      drag.closePicker()
      return mainView.navigate([{ type: 'park' }, { type: 'page', kind: 'studio' }])
    },
    /**
     * Die Seite „Einstellungen“ aus dem Ribbon und „Gehe zu“ (app-rahmen/65, 75); mit `group`
     * rollt sie zu dieser Gruppe und gibt ihrem `h2` den Fokus. Steht die Seite schon, ist der
     * Sprung kein neuer Schritt für Zurück und Vor.
     */
    async settings(group?: SettingsGroup): Promise<void> {
      drawer.close()
      drag.closePicker()
      const shown =
        mainView.page === 'settings' ||
        (await mainView.navigate([{ type: 'park' }, { type: 'page', kind: 'settings' }]))
      if (shown && group) settingsPage.jumpTo(group)
    },
    /** Die Seite „Systemmonitor“ aus dem Menü „Diagnose“ (systemmonitor/01); die Anordnung bleibt dahinter behalten. */
    systemMonitor(): void {
      drawer.close()
      drag.closePicker()
      void mainView.navigate([{ type: 'park' }, { type: 'page', kind: 'monitor' }])
    },
    /**
     * Ein Bereich ohne Übersicht (Dateien, Worktrees) aus dem Ribbon verlässt die Seite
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
    /** Ein Eintrag aus „Braucht dich“ in der Seitenleiste (app-rahmen/71): die Inbox an seiner Nachricht. */
    async openInboxAction(item: InboxAttentionItem): Promise<void> {
      drawer.close()
      drag.closePicker()
      if (await mainView.navigate([{ type: 'park' }, { type: 'page', kind: 'inbox' }])) attention.target = item
    },
    /** Eine übrige Unterhaltung aus der Seitenleiste (app-rahmen/71): die Inbox mit ihr. */
    async openInboxChat(threadId: string): Promise<void> {
      drawer.close()
      drag.closePicker()
      await chatOpen.openChat(threadId)
    },
    /** Ein Workflow oder ein laufender Lauf aus der Seitenleiste (app-rahmen/71) auf der Seite Workflows. */
    async openWorkflowItem(target: { definition: string } | { run: string }): Promise<void> {
      drawer.close()
      drag.closePicker()
      await mainView.navigate([{ type: 'park' }, { type: 'workflows', ...target }])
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
  const overviews: Record<OverviewArea, () => Promise<boolean> | boolean> = {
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
    inbox: () => actions.inbox(),
    workflows: () => actions.workflows(),
    studio: () => actions.studio()
  }

  return { ...actions, overview: (area: OverviewArea) => overviews[area]() }
}
