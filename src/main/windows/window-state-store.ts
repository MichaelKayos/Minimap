/**
 * Merkt Größe, Lage und „maximiert“ je Umgebung in `userData/window-state.json`
 * und gibt sie beim nächsten Öffnen zurück (`window-state.ts` entscheidet). Die
 * Bildschirme kommen von der Hülle (`AppShell.workAreas`).
 */
import type { WindowProfile } from '../ports/window-profile'
import type { AppWindow, Rectangle, WindowState } from '../ports/app-windows'
import type { Logger } from '../ports/logger'
import { restoredState } from './window-state'

/** Was beim Öffnen der Umgebung `path` gilt, auf den Bildschirmen `workAreas`. */
export function windowStateOf(
  store: WindowProfile['bounds'],
  path: string,
  workAreas: readonly Rectangle[],
  log: Pick<Logger, 'error'>
): WindowState {
  const value = store.read(path)
  if (value === 'unavailable') log.error('window-state.read', 'io')
  return restoredState(value, workAreas)
}

/** Ein Fenster, so weit es hier gebraucht wird. */
type StatefulWindow = Pick<AppWindow, 'on' | 'getNormalBounds' | 'isMaximized'>

/** Merkt sich die Lage, wenn das Fenster zugeht. Maximiert zählt die Lage davor. */
export function rememberWindowState(
  store: WindowProfile['bounds'],
  path: string,
  window: StatefulWindow,
  log: Pick<Logger, 'error'>
): void {
  window.on('close', () => {
    const bounds = window.getNormalBounds()
    const saved = store.save(path, { ...bounds, maximized: window.isMaximized() })
    if (saved !== true && saved.reason === 'io') log.error('window-state.write', saved.reason)
  })
}
