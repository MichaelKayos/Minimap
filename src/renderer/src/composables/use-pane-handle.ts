import { computed, type ComputedRef } from 'vue'
import type { PaneId } from '../../../shared/pane'
import { startPaneDrag } from '../explorer/file-drag'
import { useDragStore } from '../stores/drag'
import { useViewStore } from '../stores/view'
import { useMessages } from './use-i18n'

/** Was in der Kopfzeile selbst bedient wird: Das startet kein Ziehen. */
const INTERACTIVE = 'button, a, input, select, textarea, summary, [role="button"], [role="menuitem"], [role="tab"]'

/**
 * Die Kopfzeile eines Feldes als Griff zum Verschieben (app-rahmen/40). Der
 * Aufrufer setzt das Ergebnis per `v-bind` auf das `<header>`: Die freie Fläche
 * zieht das Feld, die Knöpfe und Links darin nicht. Mit nur einem Feld gibt es
 * nichts zu verschieben, dann bleibt die Kopfzeile ohne Griff. Der Griff hat
 * einen Namen für Hilfstechniken; Maus und Fingerzeig sind der Weg, die Tastatur
 * hat dafür keinen eigenen.
 */
export function usePaneHandle(pane: () => PaneId | undefined): ComputedRef<Record<string, unknown>> {
  const view = useViewStore()
  const drag = useDragStore()
  const t = useMessages()
  /** Ob der Zeiger zuletzt auf der freien Fläche der Kopfzeile aufsetzte. */
  let grabbed = false
  /** Ob dieser Griff ein Ziehen begonnen hat und es noch nicht endete. */
  let dragging = false
  let focused: HTMLElement | undefined

  return computed(() => {
    const id = pane()
    if (id === undefined || !view.isSplit || view.layout?.fixed) return {}
    return {
      draggable: 'true',
      role: 'group',
      'aria-label': t.value.environment.pane.handle,
      'data-pane-handle': id,
      onPointerdown(event: PointerEvent): void {
        grabbed = !(event.target instanceof Element && event.target.closest(INTERACTIVE))
      },
      onDragstart(event: DragEvent): void {
        // Nur die Kopfzeile selbst: Ein Link oder markierter Text darin zieht seine eigenen Daten.
        if (!grabbed || !event.dataTransfer || event.target !== event.currentTarget) return event.preventDefault()
        startPaneDrag(event.dataTransfer, id)
        dragging = true
        const active = document.activeElement
        focused = view.maximized === id && active instanceof HTMLElement ? active : undefined
        drag.paneDragStarted(id)
      },
      onDragend(): void {
        grabbed = false
        if (!dragging) return
        dragging = false
        drag.fileDragEnded()
        if (view.maximized === id && focused?.isConnected) focused.focus({ preventScroll: true })
        focused = undefined
      }
    }
  })
}
