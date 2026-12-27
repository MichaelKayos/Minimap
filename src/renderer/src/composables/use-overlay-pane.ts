import { computed } from 'vue'
import type { PaneId } from '../../../shared/pane'
import { useViewStore } from '../stores/view'
import { useOverlayEscape } from './use-overlay-escape'
import { usePaneHandle } from './use-pane-handle'

/**
 * Was jedes Feld braucht, das über der Anordnung aufgeht (Diffs, Remote-Branches):
 * seine Kopfzeile als Griff (`usePaneHandle`), Esc schließt es (`useOverlayEscape`),
 * und `active`, ob es unter mehreren Feldern das aktive ist.
 */
export function useOverlayPane(pane: () => PaneId) {
  const view = useViewStore()
  useOverlayEscape(pane)
  return {
    handle: usePaneHandle(pane),
    active: computed(() => view.isSplit && view.activePane === pane())
  }
}
