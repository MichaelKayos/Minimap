/**
 * Karten auf der Planungsfläche ziehen (releases/07, D15): der Zug aus dem Backlog oder einer Bahn, und die Flächen, die
 * ihn annehmen. Die Marke trägt nichts; gezogen wird nur innerhalb der Ansicht, was, steht im Store.
 */
import type { ScopeEntry } from '../../../shared/releases/model'
import { useReleasePlanningStore } from '../stores/release-planning'
import { useDropSurface } from './use-drop-surface'

const DRAG_TYPE = 'application/x-minimap-release-entry'

/** Der Anfang und das Ende eines Zugs; `from` ist das Release der Karte, `null` der Backlog. */
export function usePlanDrag(from: () => string | null) {
  const planning = useReleasePlanningStore()
  let frame = 0

  function start(event: DragEvent, entry: ScopeEntry, title: string): void {
    if (!event.dataTransfer) return
    event.dataTransfer.setData(DRAG_TYPE, '1')
    event.dataTransfer.effectAllowed = 'move'
    // Erst im nächsten Bild: Sonst zeigte das Bild am Zeiger schon die blasse Karte.
    frame = requestAnimationFrame(() => (planning.dragged = { entry, title, from: from() }))
  }

  function end(): void {
    cancelAnimationFrame(frame)
    planning.dragged = undefined
  }

  return { start, end }
}

/** Eine Fläche, die eine Karte annimmt: eine Bahn (`to` ihr Dateiname) oder der Backlog (`to` ist `null`). */
export function usePlanDrop(to: () => string | null) {
  const planning = useReleasePlanningStore()

  /** Ob die gezogene Karte hierher darf; der Backlog nimmt nur, was aus einer Bahn kommt. */
  const accepting = (): boolean => {
    const target = to()
    return target === null ? !!planning.dragged?.from : planning.accepts(target)
  }

  const surface = useDropSurface(
    (event) => !!event.dataTransfer?.types.includes(DRAG_TYPE) && accepting(),
    () => {
      const card = planning.dragged
      // Die Karte zieht um; an ihrem alten Platz gibt es niemanden mehr, der das Ende des Zugs meldet.
      planning.dragged = undefined
      if (card) planning.move({ entry: card.entry, from: card.from, to: to() })
    },
    () => planning.dragged,
    'move'
  )

  return { ...surface, accepting }
}
