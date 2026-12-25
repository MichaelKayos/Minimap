import { computed, type ComputedRef } from 'vue'
import type { PaneId } from '../../../shared/pane'
import { startPaneDrag } from '../explorer/file-drag'
import { useDragStore } from '../stores/drag'
import { useRightSidebarStore } from '../stores/right-sidebar'
import { useViewStore } from '../stores/view'
import { useViewPanesStore } from '../stores/view-panes'
import { useMessages } from './use-i18n'
import { useSidebarDragSource } from './use-sidebar-drag-source'

/** Was in der Kopfzeile selbst bedient wird: Das startet kein Ziehen. */
const INTERACTIVE = 'button, a, input, select, textarea, summary, [role="button"], [role="menuitem"], [role="tab"]'

/**
 * Die Kopfzeile eines Feldes als Griff zum Verschieben (app-rahmen/40). Der
 * Aufrufer setzt das Ergebnis per `v-bind` auf das `<header>`: Die freie Fläche
 * zieht das Feld, die Knöpfe und Links darin nicht. Aus einer festen Anordnung oder einem einzelnen Feld lässt sich
 * laufender Inhalt in die rechte Seitenleiste ziehen. Der Griff hat
 * einen Namen für Hilfstechniken; Maus und Fingerzeig sind der Weg, die Tastatur
 * hat dafür keinen eigenen.
 */
export function usePaneHandle(pane: () => PaneId | undefined): ComputedRef<Record<string, unknown>> {
  const view = useViewStore()
  const viewPanes = useViewPanesStore()
  const drag = useDragStore()
  const sidebar = useRightSidebarStore()
  const sidebarDrag = useSidebarDragSource()
  const t = useMessages()
  /** Ob der Zeiger zuletzt auf der freien Fläche der Kopfzeile aufsetzte. */
  let grabbed = false
  /** Ob dieser Griff ein Ziehen begonnen hat und es noch nicht endete. */
  let dragging = false
  let focused: HTMLElement | undefined

  return computed(() => {
    const id = pane()
    if (id === undefined) return {}
    // Ein gesperrtes Feld bleibt an seinem Platz: Seine Kopfzeile ist kein Griff.
    if (view.isSplit && viewPanes.isPaneLocked(id)) return {}
    const split = view.isSplit
    const item = split ? undefined : sidebar.itemInPane(id)
    if (!split && (!item || !sidebar.canDock(item))) return {}
    return {
      draggable: 'true',
      role: 'group',
      'aria-label': split ? t.value.environment.pane.handle : t.value.sidebar.dropRightSidebar,
      'data-pane-handle': split ? id : undefined,
      onPointerdown(event: PointerEvent): void {
        grabbed = !(event.target instanceof Element && event.target.closest(INTERACTIVE))
      },
      onDragstart(event: DragEvent): void {
        // Nur die Kopfzeile selbst: Ein Link oder markierter Text darin zieht seine eigenen Daten.
        if (!grabbed || !event.dataTransfer || event.target !== event.currentTarget) return event.preventDefault()
        dragging = true
        if (item) return sidebarDrag.start(event, item)
        startPaneDrag(event.dataTransfer, id)
        const active = document.activeElement
        focused = viewPanes.maximized === id && active instanceof HTMLElement ? active : undefined
        drag.paneDragStarted(id)
      },
      onDragend(): void {
        grabbed = false
        if (!dragging) return
        dragging = false
        drag.fileDragEnded()
        if (viewPanes.maximized === id && focused?.isConnected) focused.focus({ preventScroll: true })
        focused = undefined
      }
    }
  })
}
