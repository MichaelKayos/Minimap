import { opensNewTerminal } from '../frame/new-terminal-key'
import { useWindowKey } from './use-window-key'

/**
 * Das Kürzel „Neues Terminal“ (terminal/46): im Erfassen, vor xterm, sonst ginge die
 * Taste an die Shell oder an `claude`. Erkannt an der Lage der Taste, nicht am Zeichen
 * (`frame/new-terminal-key.ts`): Darum prüft es die Taste selbst statt über `useKeys`;
 * das Menü zeigt das Kürzel nur. Unter einem Overlay kommt sie nicht an (`useWindowKey`).
 */
export function useNewTerminalKey(open: () => void): void {
  useWindowKey(
    (event) => {
      if (!opensNewTerminal(event)) return
      event.preventDefault()
      event.stopPropagation()
      open()
    },
    { capture: true }
  )
}
