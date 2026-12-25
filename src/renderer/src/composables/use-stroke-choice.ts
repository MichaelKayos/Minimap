/**
 * Der mit der Tastatur gewählte Strich im Werkzeug „Verschieben“ (whiteboard-canvas/03, Kriterium 1): Pfeiltasten bewegen
 * ihn, Entf löscht ihn, Escape hebt die Wahl auf, mit denselben Tasten und Schritten wie an Karten (`keyAction`). Mit Tab
 * erreichbar ist jeder Strich (`CanvasStrokeChoices.vue`), Enter oder Leertaste wählt ihn.
 */
import { computed, ref, type ComputedRef } from 'vue'
import type { CanvasDoc } from '../../../shared/canvas/model'
import { moveStrokes, removeStrokes } from '../../../shared/canvas/strokes'
import type { Stroke } from '../../../shared/whiteboard/stroke'
import { keyAction } from '../canvas/interaction'

interface StrokeChoiceDeps {
  strokes: ComputedRef<Stroke[]>
  /** Das Werkzeug „Verschieben“ gilt, und das Board lässt sich ändern. */
  choosing: ComputedRef<boolean>
  /** Jeder Aufruf ist ein Schritt im Verlauf. */
  apply: (change: (doc: CanvasDoc) => CanvasDoc) => void
}

/** Der Strich, der den Fokus hat. */
const focusedStroke = (target: EventTarget | null): string | undefined =>
  (target instanceof Element && target.getAttribute('data-stroke')) || undefined

export function useStrokeChoice({ strokes, choosing, apply }: StrokeChoiceDeps) {
  const wanted = ref<string>()
  /** Der gewählte Strich; ein anderes Werkzeug oder ein Strich, den es nicht mehr gibt, beendet die Wahl. */
  const chosen = computed(() =>
    choosing.value && strokes.value.some(({ id }) => id === wanted.value) ? wanted.value : undefined
  )

  function clear(): void {
    wanted.value = undefined
  }

  function toggle(id: string): void {
    wanted.value = chosen.value === id ? undefined : id
  }

  /** `false`: Die Taste gilt weder dem gewählten Strich noch dem mit Fokus. */
  function onKey(event: KeyboardEvent): boolean {
    const id = chosen.value
    const focused = focusedStroke(event.target)
    const action = keyAction(event, {
      active: choosing.value,
      typing: false,
      editable: true,
      hasSelection: id !== undefined,
      onItem: focused !== undefined
    })
    if (action?.kind === 'toggle' && focused !== undefined) toggle(focused)
    else if (id === undefined) return false
    else if (action?.kind === 'clearSelection') clear()
    else if (action?.kind === 'delete') apply((doc) => removeStrokes(doc, [id]))
    else if (action?.kind === 'move') apply((doc) => moveStrokes(doc, [id], action.dx, action.dy))
    else return false
    return true
  }

  return { chosen, clear, toggle, onKey }
}
