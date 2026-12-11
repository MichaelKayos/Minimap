import { nextTick } from 'vue'
import type { Session } from '../../../shared/session'
import { activePaneElement } from '../frame/pane-element'
import { useDrawerStore } from '../stores/drawer'
import { isReadOnly, useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import { latest } from '../util/latest'

/** Die Detailansicht und ihr Fokus, aus der Übersicht oder der Seitenleiste. */
export function useItemDetail() {
  const mainView = useViewStore()
  const drawer = useDrawerStore()
  const terminals = useTerminalsStore()
  const nextDetail = latest()

  async function focus(): Promise<void> {
    const wasOpen = drawer.visible
    drawer.close({ focusWorkspace: true })
    if (wasOpen) return
    await nextTick()
    const pane = activePaneElement(mainView.activePane)
    if (pane?.contains(document.activeElement)) return
    const target = activePaneElement(mainView.activePane, true) ?? pane
    target?.focus({ preventScroll: true })
  }

  async function openSession(session: Session, provisional = false): Promise<void> {
    const isLatest = nextDetail()
    const before = mainView.view
    const reading = !provisional && isReadOnly(session)
    if (
      !provisional &&
      !reading &&
      !terminals.openIds.includes(session.id) &&
      (await terminals.showElsewhere(session.id))
    )
      return
    if (!isLatest() || mainView.view !== before) return
    if (await mainView.showDetail({ kind: 'session', id: session.id, reading })) await focus()
  }

  return { openSession, focus }
}
