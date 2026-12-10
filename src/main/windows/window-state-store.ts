/**
 * Merkt Größe, Lage und „maximiert“ je Umgebung in `userData/window-state.json`
 * und gibt sie beim nächsten Öffnen zurück (`window-state.ts` entscheidet). Die
 * Bildschirme kommen von der Hülle (`AppShell.workAreas`).
 */
import { asObject } from '../../shared/util/as-object'
import { APP_FILES, type AppData } from '../ports/app-data'
import type { AppWindow, Rectangle, WindowState } from '../ports/app-windows'
import type { Logger } from '../ports/logger'
import { restoredState } from './window-state'

function readAll(appData: AppData, log: Pick<Logger, 'error'>): Record<string, unknown> {
  try {
    return asObject(appData.read(APP_FILES.windowState))
  } catch (error) {
    log.error('window-state.read', error)
    return {}
  }
}

/** Was beim Öffnen der Umgebung `path` gilt, auf den Bildschirmen `workAreas`. */
export function windowStateOf(
  appData: AppData,
  path: string,
  workAreas: readonly Rectangle[],
  log: Pick<Logger, 'error'>
): WindowState {
  return restoredState(readAll(appData, log)[path], workAreas)
}

/** Ein Fenster, so weit es hier gebraucht wird. */
type StatefulWindow = Pick<AppWindow, 'on' | 'getNormalBounds' | 'isMaximized'>

/** Merkt sich die Lage, wenn das Fenster zugeht. Maximiert zählt die Lage davor. */
export function rememberWindowState(
  appData: AppData,
  path: string,
  window: StatefulWindow,
  log: Pick<Logger, 'error'>
): void {
  window.on('close', () => {
    const bounds = window.getNormalBounds()
    try {
      appData.update(APP_FILES.windowState, (current) => ({
        ...asObject(current),
        [path]: { ...bounds, maximized: window.isMaximized() }
      }))
    } catch (error) {
      log.error('window-state.write', error)
    }
  })
}
