import { keepsRightButton, keepsSelection } from './terminal-keys'

/** Was die Maus-Regeln vom Terminal einer Session mit eigenen Tasten wissen müssen. */
interface MouseGuardState {
  fullscreen: boolean
  attachState: string
  hasSelection: boolean
}

/**
 * Hält im Terminal einer Session mit eigenen Tasten (Windows und Linux) Mausereignisse von
 * xterm.js fern, bevor es sie an claude meldet (T14, aus `use-session-terminal.ts` gezogen in
 * infrastructure/27): die rechte Taste (`keepsRightButton`) und Bewegungen ohne Taste, solange
 * etwas markiert ist (`keepsSelection`). Lauscht in der Capture-Phase; das Ergebnis meldet ab.
 */
export function guardTerminalMouse(element: EventTarget, state: () => MouseGuardState): () => void {
  const rightButton = (event: Event): void => {
    const { fullscreen, attachState } = state()
    if (keepsRightButton(event as MouseEvent, { fullscreen, attachState, hasKeys: true })) event.stopPropagation()
  }
  const selection = (event: Event): void => {
    if (keepsSelection(event as MouseEvent, { hasKeys: true, hasSelection: state().hasSelection }))
      event.stopPropagation()
  }
  const listeners = [
    ['mousedown', rightButton],
    ['mouseup', rightButton],
    ['mousemove', selection]
  ] as const
  // Als Objekt statt `true`: Das `EventTarget` von Node überginge das Boolean beim Abmelden.
  const capture = { capture: true }
  for (const [type, listener] of listeners) element.addEventListener(type, listener, capture)
  return () => {
    for (const [type, listener] of listeners) element.removeEventListener(type, listener, capture)
  }
}
