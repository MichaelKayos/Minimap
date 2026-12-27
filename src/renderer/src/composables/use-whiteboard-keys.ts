/** Die Tasten des Whiteboards am Fenster (app-whiteboards/02); was sie bedeuten, steht in `whiteboard/keys.ts`. */
import { isTypingTarget } from '../util/typing-target'
import { whiteboardKey, type WhiteboardAction } from '../whiteboard/keys'
import { useOverlay } from './use-overlay'
import { useWindowKey } from './use-window-key'

/**
 * Die Tasten des Whiteboards (app-whiteboards/02). Sperrt es die App (`blocking`), liegt es im Stapel der Overlays, und
 * die App bekommt keine Taste. Sonst (Laserpointer, app-whiteboards/04) gelten sie nur mit dem Fokus darin (`focused`).
 */
export function useWhiteboardKeys(
  run: (action: WhiteboardAction) => void,
  { blocking, focused }: { blocking: () => boolean; focused: () => boolean }
): void {
  const overlay = useOverlay('dialog', blocking)

  function onKey(event: KeyboardEvent): void {
    const action = whiteboardKey(event)
    if (!action || (action.kind !== 'save' && isTypingTarget(event.target as HTMLElement | null))) return
    event.preventDefault()
    event.stopPropagation()
    run(action)
  }
  useWindowKey(onKey, { owner: overlay, capture: true })
  useWindowKey((event) => !blocking() && focused() && onKey(event), { capture: true })
}
