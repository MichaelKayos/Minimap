import { defineStore } from 'pinia'
import type { SessionProgress } from '../../../shared/session-progress'
import { renameBlock, type Session, type SessionMenuChoice, type SessionMenuEntry } from '../../../shared/session'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { titleOf } from '../status'
import { useDialogsStore } from './dialogs'
import { useNoticesStore, type PendingStop } from './notices'
import { stopOption, useTerminalsStore } from './terminals'
import { canOpen } from '../session-facts'

/**
 * Das Rechtsklick-Menü einer Session und was daraus folgt: Beenden mit seinen
 * Hinweisen, Umbenennen, Fortsetzen. Aus dem Terminals-Store gezogen (technik/136).
 */
export const useSessionMenuStore = defineStore('sessionMenu', () => {
  const terminals = useTerminalsStore()
  const notices = useNoticesStore()
  const dialogs = useDialogsStore()
  let requestId = 0

  /** Rückfrage und Meldungen kommen vom Hauptprozess. */
  async function stop(session: Session): Promise<void> {
    const { id } = session
    if (notices.pendingStops.has(id)) return
    const pending: PendingStop = { requestId: ++requestId, title: titleOf(session), phase: 'checking' }
    notices.pendingStops.set(id, pending)
    let success: boolean
    try {
      if (!(await api.sessions.stop({ sessionId: id, title: pending.title, requestId: pending.requestId }))) return
      // Ein gescheitertes Terminal hatte kein `attach` mehr, das enden konnte.
      if (terminals.openIds.includes(id)) terminals.showStopped(id)
      success = true
    } catch {
      success = false
    } finally {
      notices.pendingStops.delete(id)
    }
    notices.showStopped(id, pending.title, success)
  }

  /** „Fortsetzen“ im Hinweis „Session beendet“. */
  function undoStop(): void {
    const sessionId = notices.takeUndo()
    if (sessionId) void terminals.resume(sessionId)
  }

  /** Zeigt das Rechtsklick-Menü der Kachel, nur mit dem, was gerade geht. */
  function showMenu(session: Session): void {
    const entries: SessionMenuEntry[] = []
    const add = (action: SessionMenuEntry['action'], label: string, enabled = true): void => {
      entries.push({ action, label, enabled })
    }
    const words = m().environment.sessionMenu
    if (canOpen(session) || terminals.openIds.includes(session.id)) add('open', words.open)
    // Wie ✎: gesperrt steht der Grund dabei.
    const blocked = renameBlock(session, m())
    add('rename', blocked ? words.renameBlocked(blocked) : words.rename, !blocked)
    if (session.location === 'nowhere') add('resume', words.resume, !terminals.resuming.has(session.id))
    const stoppable = stopOption(session)
    if (stoppable) add('stop', stoppable.blocked ?? words.stop, !stoppable.blocked && !notices.pendingStops.has(session.id))
    api.sessions.showMenu({ sessionId: session.id, entries })
  }

  /** Führt aus, was im Menü gewählt wurde, nach dem heutigen Stand. */
  function choose({ sessionId, action }: SessionMenuChoice): void {
    const session = terminals.known(sessionId)
    if (!session) return
    if (action === 'stop') void stop(session)
    else if (action === 'rename') dialogs.openRename(session)
    else if (action === 'resume') {
      // In der Leseansicht ist auch die Meldung zu sehen, falls es scheitert.
      terminals.read(sessionId)
      void terminals.resume(sessionId)
    } else void terminals.openSession(session)
  }

  function showProgress(progress: SessionProgress): void {
    if (progress.kind === 'start') return
    const state = notices.pendingStops.get(progress.sessionId)
    if (state?.requestId === progress.requestId) {
      notices.pendingStops.set(progress.sessionId, { ...state, phase: progress.phase })
    }
  }

  /** Hört auf den Hauptprozess, solange das Fenster offen ist. */
  let following = false
  function follow(): void {
    if (following) return
    following = true
    api.sessions.onMenuChosen(choose)
    api.sessions.onProgress(showProgress)
  }

  return { stop, undoStop, showMenu, choose, follow }
})
