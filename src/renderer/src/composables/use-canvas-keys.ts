import type { ComputedRef } from 'vue'
import { isTypingTarget, keyAction, keyBelongsHere, moveSelection, type KeyAction } from '../canvas/interaction'
import type { createCanvasDocument } from './use-canvas-document'

interface CanvasKeysDeps {
  canvas: ReturnType<typeof createCanvasDocument>
  /** Das Element der Canvas-Ansicht. */
  root: () => HTMLElement | undefined
  usable: () => boolean
  active: () => boolean
  editable: () => boolean
  selection: ComputedRef<{ nodes: string[]; edges: string[] }>
  hasSelection: () => boolean
  remove: () => void
  clearSelection: () => void
  selectAll: () => void
}

/**
 * Die Tasten einer Canvas (`keyAction`): Löschen, Rückgängig, alles wählen, Auswahl aufheben, Pfeile.
 * Gibt den Zuhörer zurück; die Ansicht meldet ihn mit `useWindowKey` an.
 */
export function useCanvasKeys(deps: CanvasKeysDeps): (event: KeyboardEvent) => void {
  const { canvas, selection } = deps

  /**
   * Gehört die Taste dieser Canvas? Ein Overlay darüber (etwa die Dateisuche) hat
   * Vorrang; dann kommt sie gar nicht an (`useWindowKey`). Andere Felder auch.
   */
  function ownsKey(event: KeyboardEvent): boolean {
    if (event.defaultPrevented || event.isComposing || !deps.usable()) return false
    // Nur, wenn der Fokus in diesem Feld liegt oder nirgends (Baum, Teiler, Leisten anderer Felder gehören sich selbst).
    const element = deps.root()
    if (!element || element.getClientRects().length === 0) return false
    const scope = element.parentElement ?? element
    return keyBelongsHere(event.target, document.body, scope)
  }

  /** Was jede Tasten-Aktion an der Canvas tut. */
  const KEY_ACTIONS: { [K in KeyAction['kind']]: (action: Extract<KeyAction, { kind: K }>) => void } = {
    delete: () => deps.remove(),
    undo: () => canvas.undo(),
    redo: () => canvas.redo(),
    selectAll: () => deps.selectAll(),
    clearSelection: () => deps.clearSelection(),
    move: (action) => {
      const chosen = selection.value
      // Aufeinanderfolgende Pfeiltasten auf derselben Auswahl sind ein Schritt.
      canvas.apply((d) => moveSelection(d, chosen, action.dx, action.dy), {
        undoGroup: `arrows:${[...chosen.nodes].sort().join(',')}`
      })
    }
  }

  function onKeydown(event: KeyboardEvent): void {
    if (!ownsKey(event)) return
    const action = keyAction(event, {
      active: deps.active(),
      typing: isTypingTarget(event.target as HTMLElement | null),
      editable: deps.editable(),
      hasSelection: deps.hasSelection()
    })
    if (!action) return
    event.preventDefault()
    ;(KEY_ACTIONS[action.kind] as (action: KeyAction) => void)(action)
  }

  return onKeydown
}
