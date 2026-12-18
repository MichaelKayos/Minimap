import type { PaneId } from '../../../shared/pane'
import { handlesEscape } from '../preview/escape'
import { useViewStore } from '../stores/view'
import { useWindowKey } from './use-window-key'

/** Tippt der Nutzer gerade, etwa die Commit-Nachricht in der Git-Leiste? Dann gehört Esc dem Feld. */
function typing(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false
  return target.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)
}

/**
 * Esc schließt das Overlay, das dieses Feld zeigt (`showOverlay`), und holt die
 * Anordnung darunter zurück, auch wenn der Fokus noch in der Git-Leiste steht.
 * Was darüber liegt, etwa ein Menü oder ein Dialog, nimmt Esc vorher (`useWindowKey`).
 */
export function useOverlayEscape(pane: () => PaneId): void {
  const mainView = useViewStore()
  useWindowKey((event) => {
    if (!handlesEscape(event, true) || typing(event.target)) return
    if (mainView.closeOverlay(pane())) event.preventDefault()
  })
}
