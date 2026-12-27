import { useWindowKey } from './use-window-key'
import { focusedCard, isOnSurface, keyAction, keyBelongsHere, type KeyAction } from '../canvas/interaction'
import { isTypingTarget } from '../util/typing-target'

/** Der Ausschnitt und die Wahl einer Karte mit der Tastatur (whiteboard-canvas/03, Kriterium 1). */
interface SurfaceKeys {
  zoomIn: () => void
  zoomOut: () => void
  fit: () => void
  pan: (dx: number, dy: number) => void
  /** Ob sich Karten gerade wählen lassen; im Zeichenmodus nicht. */
  choosing: () => boolean
  toggle: (id: string) => void
}

interface CanvasKeysDeps {
  undo: () => void
  redo: () => void
  move: (dx: number, dy: number) => void
  /** Das Element der Canvas-Ansicht. */
  root: () => HTMLElement | undefined
  usable: () => boolean
  active: () => boolean
  editable: () => boolean
  hasSelection: () => boolean
  remove: () => void
  clearSelection: () => void
  selectAll: () => void
  /** Tasten derselben Ansicht, die vor diesen gelten und sie anhalten dürfen, etwa die der Zeichenwerkzeuge. */
  first?: (event: KeyboardEvent) => void
  /** Nur ein Whiteboard hat sie; ohne bleiben diese Tasten unbeantwortet. */
  surface?: SurfaceKeys | undefined
}

/**
 * Die Tasten einer Canvas (`keyAction`): Löschen, Rückgängig, alles wählen, Auswahl aufheben, Pfeile.
 * Mit `surface` auch Zoom, Einpassen, Verschieben des Ausschnitts und die Wahl der Karte mit Fokus.
 * Im Erfassen, vor FilePreview: Esc hebt nur die Auswahl auf und schließt nicht das Feld.
 */
export function useCanvasKeys(deps: CanvasKeysDeps): void {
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
  const KEY_ACTIONS: {
    [K in KeyAction['kind']]: (action: Extract<KeyAction, { kind: K }>, target: EventTarget | null) => void
  } = {
    delete: deps.remove,
    undo: deps.undo,
    redo: deps.redo,
    selectAll: deps.selectAll,
    clearSelection: deps.clearSelection,
    move: (action) => deps.move(action.dx, action.dy),
    toggle: (_action, target) => {
      const id = focusedCard(target)
      if (id !== undefined) deps.surface?.toggle(id)
    },
    zoomIn: () => deps.surface?.zoomIn(),
    zoomOut: () => deps.surface?.zoomOut(),
    fit: () => deps.surface?.fit(),
    pan: (action) => deps.surface?.pan(action.dx, action.dy)
  }

  function onKeydown(event: KeyboardEvent): void {
    if (!ownsKey(event)) return
    const action = keyAction(event, {
      active: deps.active(),
      typing: isTypingTarget(event.target as HTMLElement | null),
      editable: deps.editable(),
      hasSelection: deps.hasSelection(),
      onSurface: !!deps.surface && isOnSurface(event.target),
      onItem: !!deps.surface?.choosing() && focusedCard(event.target) !== undefined
    })
    if (!action) return
    event.preventDefault()
    ;(KEY_ACTIONS[action.kind] as (action: KeyAction, target: EventTarget | null) => void)(action, event.target)
  }

  if (deps.first) useWindowKey(deps.first, { capture: true })
  useWindowKey(onKeydown, { capture: true })
}
