/**
 * In welches Feld eine Session kommt (oberflaechen-architektur/03): öffnen, daneben, an einer Randzone, in ein leeres
 * Feld, der Wechsel in der Leiste und der Weg zurück ins Raster. Anhängen, Aufbau und Wiederaufnehmen hält
 * `stores/terminals.ts`; dieser Store kennt ihn, umgekehrt nicht.
 */
import { defineStore } from 'pinia'
import type { SessionId } from '../../../shared/brands'
import type { PaneId } from '../../../shared/pane'
import type { Session } from '../../../shared/session'
import type { DropTarget } from '../frame/edge-drop'
import { canOpen } from '../sessions/session-facts'
import { isReadOnly, sessionContent, useTerminalsStore } from './terminals'
import { useViewStore } from './view'
import { useViewPanesStore } from './view-panes'
import { useViewTabsStore } from './view-tabs'

export const useSessionPanesStore = defineStore('sessionPanes', () => {
  const terminals = useTerminalsStore()
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const viewPanes = useViewPanesStore()

  /** Jede Session ist in der App höchstens einmal offen. */
  async function open(sessionId: SessionId, stillWanted = terminals.newFocusIntent()): Promise<void> {
    if (!stillWanted() || terminals.replaced(sessionId)) return
    if (!terminals.isHere(sessionId) && (await terminals.showElsewhere(sessionId, stillWanted)) !== 'unavailable')
      return
    if (stillWanted() && !terminals.replaced(sessionId)) terminals.show(sessionId)
  }

  /**
   * Zurück ins Raster: Ein Workspace-Tab bleibt mit allem darin stehen und fragt
   * darum nichts, auch keine Canvas; der lose Tab geht zurück, etwa vom Start einer
   * neuen Session ins Board darunter oder ins Raster (`leave`).
   */
  async function back(): Promise<void> {
    terminals.newFocusIntent(false)
    await view.navigate({ type: 'leave' })
  }

  /** Die Session, wenn sie in ein Feld kann: bekannt, mit Ort oder schon angehängt. */
  function openable(sessionId: SessionId): Session | undefined {
    const session = terminals.known(sessionId)
    return session && (canOpen(session) || terminals.openIds.includes(sessionId)) ? session : undefined
  }

  /**
   * Eine Session im neuen Feld an einer Randzone oder am äußeren Rand. Steht
   * sie schon in einem Feld, wird nur dieses aktiv (bis app-rahmen/40 sie verschiebt).
   */
  function openSessionAt(target: DropTarget, sessionId: SessionId): void {
    const session = openable(sessionId)
    if (!session || !view.layout) return
    const existing = viewTabs.paneOfSession(sessionId)
    if (existing !== undefined) return viewPanes.activate(existing)
    viewPanes.splitAt(target, sessionContent(session))
  }

  /** Eine neu gestartete Session kommt in das Feld, das beim Start für sie leer blieb, und bekommt die Tastatur. */
  function replaceWithSession(pane: PaneId, sessionId: SessionId): void {
    terminals.add(sessionId)
    terminals.replaceIn(pane, { kind: 'session', id: sessionId, reading: false }, [{ type: 'activate', pane }])
  }

  /** „Session wählen“ im leeren Feld: Die Session kommt in dieses Feld. */
  function openSessionInto(pane: PaneId, sessionId: SessionId): void {
    const session = openable(sessionId)
    if (session) void viewPanes.fillPane(pane, sessionContent(session))
  }

  /** „Daneben öffnen“ im Session-Baum (sessions/42): rechts neben dem aktiven Feld. */
  function openSessionBeside(sessionId: SessionId): void {
    const pane = view.activePane
    if (pane !== undefined) openSessionAt({ pane, edge: 'right' }, sessionId)
  }

  /**
   * Öffnet die Session je nach Ort als Leseansicht oder als Terminal: in ihrem
   * Feld oder in einem neuen (terminal/35). Nichts verlässt ein Feld, also fragt
   * keine Canvas.
   */
  function openSession(session: Session): Promise<void> {
    const stillWanted = terminals.newFocusIntent()
    if (isReadOnly(session)) terminals.openReading(session.id)
    else {
      // Steht die Session schon in einem Tab, kommt er nach vorn, und ihr Feld wird aktiv (app-rahmen/92).
      const pane = terminals.paneIn(session.id)
      // Zeigt das Feld sie noch als Leseansicht statt als Terminal, wechselt es.
      if (pane?.content?.kind === 'session' && !pane.content.reading) viewPanes.activate(pane.id)
      else void open(session.id, stillWanted)
    }
    return Promise.resolve()
  }

  /** Der Wechsel in der Leiste behält die anderen Felder und die Teiler. */
  async function switchSession(session: Session): Promise<void> {
    const stillWanted = terminals.newFocusIntent()
    const pane = terminals.paneIn(session.id)
    if (pane !== undefined) return viewPanes.activate(pane.id)
    if (!isReadOnly(session)) return open(session.id, stillWanted)
    terminals.openReading(session.id)
  }

  return {
    open,
    back,
    /** Randzonen, äußerer Rand und das Popup mit dem Raster. */
    openSessionAt,
    replaceWithSession,
    openSessionInto,
    openSessionBeside,
    openSession,
    switchSession
  }
})
