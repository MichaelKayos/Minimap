import { defineStore } from 'pinia'
import type { SessionProgress } from '../../../shared/session-progress'
import {
  menuEntries,
  sessionMenuCommands,
  type MenuEntry,
  type SessionMenuCommandId,
  type SessionMenuState
} from '../../../shared/commands'
import { renameBlock, type Session, type SessionMenuChoice } from '../../../shared/session'
import { api } from '../app/api'
import { followOnce } from '../composables/use-followers'
import { useShowAlone } from '../composables/use-show-alone'
import { m } from '../composables/use-i18n'
import { titleOf } from '../sessions/status'
import { useDialogsStore } from './dialogs'
import { useNoticesStore, type PendingStop } from './notices'
import { useRightSidebarStore } from './right-sidebar'
import { useStartupStore } from './startup'
import { useSessionPanesStore } from './session-panes'
import { stopOption, useTerminalsStore } from './terminals'
import { useViewStore } from './view'
import { useViewPanesStore } from './view-panes'
import { useViewTabsStore } from './view-tabs'
import { useWorkflowStateStore } from './workflow-state'
import { canOpen, openable } from '../sessions/session-facts'
import { canOpenBeside } from '../sessions/session-tree'

/**
 * Das Rechtsklick-Menü einer Session und was daraus folgt: Beenden mit seinen
 * Hinweisen, Umbenennen, Fortsetzen. Aus dem Terminals-Store gezogen (user-interface/02).
 * Kachel (natives Menü) und Session-Baum (`ContextMenu.vue`) zeigen dasselbe
 * Menü aus dem Register (`sessionMenuCommands`, user-interface/05); den Zustand dafür
 * trägt `entries` hier zusammen.
 */
export const useSessionMenuStore = defineStore('sessionMenu', () => {
  const terminals = useTerminalsStore()
  const sessionPanes = useSessionPanesStore()
  const notices = useNoticesStore()
  const dialogs = useDialogsStore()
  const startup = useStartupStore()
  const board = useWorkflowStateStore()
  const view = useViewStore()
  const viewPanes = useViewPanesStore()
  const viewTabs = useViewTabsStore()
  const sidebar = useRightSidebarStore()
  const { openSession: openAlone, openSessionInNewTab } = useShowAlone()
  let requestId = 0
  /** Sessions, deren Feld das Beenden geschlossen hat: „Fortsetzen“ holt sie dorthin zurück. */
  const closedPanes = new Set<string>()

  /**
   * Rückfrage und Meldungen kommen vom Hauptprozess. Ist sie beendet, schließt
   * ihr Feld (das einzige bleibt leer stehen); bis dahin zeigen Kachel,
   * Kopfzeile, Tabelle und Baum „wird beendet …“ mit Kreis.
   */
  async function stop(session: Session): Promise<void> {
    const { id } = session
    if (notices.pendingStops.has(id)) return
    const pending: PendingStop = { requestId: ++requestId, title: titleOf(session), phase: 'checking' }
    notices.pendingStops.set(id, pending)
    let success: boolean
    try {
      const result = await api.sessions.stop({ sessionId: id, title: pending.title, requestId: pending.requestId })
      // Abgebrochen, oder gescheitert: Die Meldung dazu zeigt der Hauptprozess.
      if (!result.ok || !result.stopped) return
      // Ein gescheitertes Terminal hatte kein `attach` mehr, das enden konnte.
      if (terminals.openIds.includes(id)) terminals.showStopped(id)
      const pane = viewTabs.paneOfSession(id)
      if (pane !== undefined) {
        closedPanes.add(id)
        void viewPanes.closePane(pane)
      }
      success = true
    } catch {
      success = false
    } finally {
      notices.pendingStops.delete(id)
    }
    notices.showStopped(id, pending.title, success)
  }

  /**
   * „Fortsetzen“ im Hinweis „Session beendet“. Schloss das Beenden ihr Feld,
   * kommt sie erst als Leseansicht zurück, dann übernimmt das Terminal, wie
   * „Fortsetzen“ im Menü. Sonst läuft sie im Hintergrund wieder an.
   */
  function undoStop(): void {
    const sessionId = notices.takeUndo()
    if (!sessionId) return
    if (!closedPanes.delete(sessionId)) return void terminals.resume(sessionId)
    const reading = { kind: 'session', id: sessionId, reading: true } as const
    void view.navigate({ type: 'show', content: reading }).then(() => terminals.resume(sessionId))
  }

  /** Das Ticket, das sie nennt. */
  function ticketOf(session: Session): string | undefined {
    const ids = [session.id, ...(session.replaces ?? [])]
    return board.tickets.find(({ sessions }) => ids.some((id) => sessions.includes(id)))?.path
  }

  /** Hängt sie am Feature selbst (sessions/54)? */
  function featureHolds(session: Session): boolean {
    const ids = [session.id, ...(session.replaces ?? [])]
    return board.features.some(({ sessions }) => ids.some((id) => sessions.includes(id)))
  }

  /** Das Menü einer Session nach dem heutigen Stand. */
  function entries(session: Session, place: SessionMenuState['place']): MenuEntry<SessionMenuCommandId>[] {
    const state: SessionMenuState = {
      native: session.kind === 'native',
      place,
      openable: openable(session, terminals.openIds),
      // Nur, was in keinem Feld steht (app-rahmen/39).
      canOpenBeside: canOpenBeside({ openable: canOpen(session), inField: viewTabs.sessionsInPanes.has(session.id) }),
      canMoveToSidebar: sidebar.canMoveSession(session),
      renameBlocked: renameBlock(session, m()),
      ended: session.location === 'nowhere',
      resuming: terminals.resuming.has(session.id),
      // Aus einem entfernten Worktree nur lesbar (worktree-management/11).
      startBlocked: session.worktreeRemoved
        ? m().environment.worktree.removed
        : session.kind === 'native'
          ? undefined
          : startup.sessionBlockText,
      stop: stopOption(session),
      stopping: notices.pendingStops.has(session.id),
      ticket: !!ticketOf(session),
      linked: !!ticketOf(session) || featureHolds(session),
      linkable: board.features.some(({ sunset }) => !sunset)
    }
    return menuEntries(sessionMenuCommands, m(), state, api.host.id)
  }

  /** Das native Menü der Kachel; ohne Tooltip steht der Grund im Eintrag. */
  function showMenu(session: Session): void {
    api.sessions.showMenu({
      sessionId: session.id,
      entries: entries(session, 'tile').map(({ id, plainLabel, enabled }) => ({
        action: id,
        label: plainLabel,
        enabled
      }))
    })
  }

  /** Führt die Wahl im Menü der Kachel aus. */
  function choose({ sessionId, action }: SessionMenuChoice): void {
    const session = terminals.known(sessionId)
    if (!session) return
    if (action === 'session-stop') void stop(session)
    else if (action === 'session-rename') dialogs.openRename(session)
    else if (action === 'session-resume') {
      // In der Leseansicht ist auch die Meldung zu sehen, falls es scheitert. Sie ersetzt nur das
      // aktive Feld, wie ein Klick auf die Kachel; steht sie schon in einem Tab, kommt dieser nach vorn (app-rahmen/92).
      void sessionPanes.openSession(session).then(() => terminals.resume(sessionId))
    } else if (action === 'session-open') void openAlone(session)
    else if (action === 'session-new-tab') void openSessionInNewTab(session)
    else if (action === 'session-right-sidebar') void sidebar.showSession(session)
  }

  function showProgress(progress: SessionProgress): void {
    if (progress.kind !== 'stop') return
    const state = notices.pendingStops.get(progress.sessionId)
    if (state?.requestId === progress.requestId) {
      notices.pendingStops.set(progress.sessionId, { ...state, phase: progress.phase })
    }
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  const follow = followOnce(() => [api.sessions.onMenuChosen(choose), api.sessions.onProgress(showProgress)])

  return { stop, undoStop, ticketOf, entries, showMenu, choose, follow }
})
