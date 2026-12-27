import { api } from '../app/api'
import { keyBelongsToTerminal } from '../frame/history-keys'
import { tabKeyOf, type TabKey } from '../frame/tab-keys'
import { useWindowKey } from './use-window-key'

/**
 * Die Kürzel der Tabs im Erfassen, vor xterm.js (app-rahmen/98, `frame/tab-keys.ts`): Strg+Tab und Strg+Bild ab/auf
 * erreichen die CLI nie, auch unter macOS nicht, wo das Terminal keine eigene Tastenregel hat. Strg+1 bis 9 und Strg+T
 * lässt es im Terminal unter Windows und Linux durch. Unter einem Overlay kommen die Tasten nicht an (`useWindowKey`):
 * Die Suche behält ihr Strg+Tab für ihre Reiter.
 */
export function useTabKeys(run: (key: TabKey) => void): void {
  useWindowKey(
    (event) => {
      const key = tabKeyOf(event, api.host.id, keyBelongsToTerminal(event.target, api.host))
      if (!key) return
      event.preventDefault()
      event.stopPropagation()
      // Gehalten wechselt Strg+Tab weiter; ein neuer Tab entsteht nur einmal.
      if (!(event.repeat && 'command' in key && key.command === 'newTab')) run(key)
    },
    { capture: true }
  )
}
