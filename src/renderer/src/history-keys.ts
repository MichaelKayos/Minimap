/**
 * Kürzel und Maustasten für Zurück und Vor (app-rahmen/30).
 *
 * Alt+← und Alt+→ wie im Browser, unter macOS Cmd+[ und Cmd+]. Im Terminal
 * bleiben Alt+← und Alt+→ bei `claude`: xterm.js schickt dafür die Sequenz der
 * Wortsprünge der Eingabezeile, und die gehört der Eingabe. Dort wirken nur die
 * Knöpfe und die Maustasten.
 */
import type { HostInfo } from '../../shared/host'

type Direction = 'back' | 'forward'

type HistoryKey = Pick<KeyboardEvent, 'key' | 'altKey' | 'ctrlKey' | 'shiftKey' | 'metaKey' | 'isComposing'> & {
  getModifierState?: (key: string) => boolean
}

/** Das Kürzel, so wie es im Tooltip steht. */
export function historyShortcut(host: Pick<HostInfo, 'id'>, direction: Direction): string {
  if (host.id === 'darwin') return direction === 'back' ? 'Cmd+[' : 'Cmd+]'
  return direction === 'back' ? 'Alt+←' : 'Alt+→'
}

/** Welche Richtung eine Taste meint. AltGr (Strg+Alt) und Eingabe-Editoren bleiben unberührt. */
export function directionOfKey(event: HistoryKey, host: Pick<HostInfo, 'id'>): Direction | undefined {
  if (event.isComposing || event.shiftKey) return undefined
  if (host.id === 'darwin') {
    if (!event.metaKey || event.altKey || event.ctrlKey) return undefined
    return event.key === '[' ? 'back' : event.key === ']' ? 'forward' : undefined
  }
  if (!event.altKey || event.ctrlKey || event.metaKey || event.getModifierState?.('AltGraph')) return undefined
  return event.key === 'ArrowLeft' ? 'back' : event.key === 'ArrowRight' ? 'forward' : undefined
}

/** Die Maustasten „Zurück“ (3) und „Vor“ (4). */
export function directionOfButton(button: number): Direction | undefined {
  return button === 3 ? 'back' : button === 4 ? 'forward' : undefined
}

/** Im Terminal gehören Alt+← und Alt+→ der Eingabezeile; Cmd+[ und Cmd+] hat dort niemand. */
export function keyBelongsToTerminal(target: EventTarget | null, host: Pick<HostInfo, 'id'>): boolean {
  return host.id !== 'darwin' && target instanceof Element && !!target.closest('.xterm')
}
