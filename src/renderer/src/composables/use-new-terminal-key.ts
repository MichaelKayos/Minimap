import { api } from '../app/api'
import { opensNewTerminal } from '../frame/new-terminal-key'
import { useWindowKey } from './use-window-key'

/**
 * Das Kürzel „Neues Terminal“ im Erfassen, vor xterm, damit es nicht an die
 * Shell oder an `claude` geht. Unter einem Overlay kommt es nicht an (`useWindowKey`).
 */
export function useNewTerminalKey(open: () => void): void {
  useWindowKey(
    (event) => {
      if (!opensNewTerminal(event, api.host.id)) return
      event.preventDefault()
      event.stopPropagation()
      open()
    },
    { capture: true }
  )
}
