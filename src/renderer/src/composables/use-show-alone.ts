import { nextTick } from 'vue'
import type { Session } from '../../../shared/session'
import { activePaneElement } from '../frame/pane-element'
import { useDrawerStore } from '../stores/drawer'
import { useRecentItemsStore } from '../stores/recent-items'
import { isReadOnly, useTerminalsStore } from '../stores/terminals'
import { useViewStore } from '../stores/view'
import { useViewTabsStore } from '../stores/view-tabs'
import { useViewOpenStore } from '../stores/view-open'

/** Eine Session allein im losen Tab oder in einem neuen (app-rahmen/92) und der Fokus danach, aus der Übersicht oder der Seitenleiste. */
export function useShowAlone() {
  const mainView = useViewStore()
  const mainViewOpen = useViewOpenStore()
  const mainViewTabs = useViewTabsStore()
  const drawer = useDrawerStore()
  const terminals = useTerminalsStore()
  const recent = useRecentItemsStore()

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

  /**
   * Wohin die Session geht, `undefined`: Sie steht schon in einem anderen Fenster und kommt dort nach vorn (ein Ort
   * über alle Fenster, Entscheidung 17), oder der Wunsch ist überholt. Sonst, ob sie als Leseansicht aufgeht.
   */
  async function placeHere(session: Session, provisional: boolean): Promise<{ reading: boolean } | undefined> {
    // Zählt als zuletzt verwendet (suche/05), auch wenn die Session schon woanders steht.
    recent.note('session', session.id)
    const stillWanted = terminals.newFocusIntent()
    const reading = !provisional && isReadOnly(session)
    if (
      !provisional &&
      !reading &&
      !terminals.isHere(session.id) &&
      (await terminals.showElsewhere(session.id, stillWanted)) !== 'unavailable'
    )
      return undefined
    return stillWanted() ? { reading } : undefined
  }

  async function openSession(session: Session, provisional = false): Promise<void> {
    const here = await placeHere(session, provisional)
    if (here && (await mainViewOpen.showAlone({ kind: 'session', id: session.id, reading: here.reading })))
      await focus()
  }

  /**
   * Mod+Klick, Mittelklick und „In neuem Tab öffnen“ (app-rahmen/92, Entscheidung 5): ein fester Tab mit der
   * Session; steht sie schon in einem Tab, kommt dieser nach vorn. Wie beim Öffnen zuerst das andere Fenster.
   */
  async function openSessionInNewTab(session: Session): Promise<void> {
    const here = await placeHere(session, false)
    if (!here) return
    const content = { kind: 'session', id: session.id, reading: here.reading } as const
    if (await mainViewTabs.openInNewTab({ content })) await focus()
  }

  /** Ebenso ein Terminal; eine Shell gehört nur zu ihrem Fenster, ein anderes kennt sie nicht. */
  async function openShellInNewTab(shell: string): Promise<void> {
    if (await mainViewTabs.openInNewTab({ content: { kind: 'shell', shell } })) await focus()
  }

  return { openSession, openSessionInNewTab, openShellInNewTab, focus }
}
