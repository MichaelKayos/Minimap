import { nextTick } from 'vue'
import type { Session } from '../../../shared/session'
import { activePaneElement } from '../frame/pane-element'
import { isFullscreen } from '../frame/workspace-view'
import { useDragStore } from '../stores/drag'
import { useDrawerStore } from '../stores/drawer'
import { useNewSessionStore } from '../stores/new-session'
import { useSessionsStore } from '../stores/sessions'
import { isReadOnly, useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import { useWorkflowBoardStore } from '../stores/workflow-board'
import { useWorkflowDialogsStore } from '../stores/workflow-dialogs'
import { useWorkflowNavigationStore } from '../stores/workflow-navigation'
import { measureAfterPaint } from '../util/performance'
import { latest } from '../util/latest'
import { useQuickStartHere } from './use-quick-start-here'
import type { SessionId } from '../../../shared/brands'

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
  const drawer = useDrawerStore()
  const drag = useDragStore()
  const navigation = useWorkflowNavigationStore()
  const board = useWorkflowBoardStore()
  const newSessions = useNewSessionStore()
  const workflowDialogs = useWorkflowDialogsStore()
  const quickStartHere = useQuickStartHere()
  const nextDetail = latest()

  async function focusItem(): Promise<void> {
    const wasOpen = drawer.visible
    drawer.close(intoWorkspace)
    if (wasOpen) return
    await nextTick()
    const pane = activePaneElement(mainView.activePane)
    if (pane?.contains(document.activeElement)) return
    ;(activePaneElement(mainView.activePane, true) ?? pane)?.focus({ preventScroll: true })
  }

  /** Ein Klick im Session-Baum: die Session in der Detailansicht. */
  async function open(session: Session): Promise<void> {
    const isLatest = nextDetail()
    const before = mainView.view
    const reading = isReadOnly(session)
    if (!reading && !terminals.openIds.includes(session.id) && (await terminals.showElsewhere(session.id))) return
    if (!isLatest() || mainView.view !== before) return
    if (await mainView.showDetail({ kind: 'session', id: session.id, reading })) await focusItem()
  }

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

  return {
    open,
    openTicket,
    features,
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
    /** Eine Datei aus dem Explorer ist in der Vorschau offen. */
    openedFile(): void {
      void focusItem()
    },
    async workspace(): Promise<void> {
      drag.closePicker()
      if (await mainView.navigate({ type: 'workspace' })) await focusItem()
    },
    /** „Alle Sessions“ über dem Baum; der Fokus geht danach ins Raster. */
    async allSessions(): Promise<void> {
      await mainView.navigate([...toGrid])
      drawer.close(intoWorkspace)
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
    /** Das Plus neben „Features“: dort „Neues Feature“; der Dialog gehört zur Feature-Ansicht. */
    newFeature(): void {
      features()
      workflowDialogs.openNewFeature()
    }
  }
}
