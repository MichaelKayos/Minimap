/**
 * Kürzel und Maustasten für Zurück und Vor (app-rahmen/30).
 *
 * Alt+← und Alt+→ wie im Browser, unter macOS Cmd+[ und Cmd+] (`history-back`,
 * `history-forward` im Register; die Taste vergleicht `useKeys`). Im Terminal
 * bleiben Alt+← und Alt+→ bei `claude`: xterm.js schickt dafür die Sequenz der
 * Wortsprünge der Eingabezeile, und die gehört der Eingabe. Dort wirken nur die
 * Knöpfe und die Maustasten.
 */
import { commandKeys } from '../../../shared/commands'
import { keyLabel } from '../../../shared/command-keys'
import type { HostInfo } from '../../../shared/host'

type Direction = 'back' | 'forward'

/** Das Kürzel aus dem Register, wie im Tooltip. */
export function historyShortcut(host: Pick<HostInfo, 'id'>, direction: Direction): string {
  return keyLabel(commandKeys(host.id, `history-${direction}`))
}

/** Die Maustasten „Zurück“ (3) und „Vor“ (4). */
export function directionOfButton(button: number): Direction | undefined {
  return button === 3 ? 'back' : button === 4 ? 'forward' : undefined
}

/** Im Terminal gehören Alt+← und Alt+→ der Eingabezeile; Cmd+[ und Cmd+] hat dort niemand. */
export function keyBelongsToTerminal(target: EventTarget | null, host: Pick<HostInfo, 'id'>): boolean {
  return host.id !== 'darwin' && target instanceof Element && !!target.closest('.xterm')
}
