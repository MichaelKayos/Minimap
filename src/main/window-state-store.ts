/**
 * Merkt Größe, Lage und „maximiert“ je Umgebung in `userData/window-state.json`
 * und gibt sie beim nächsten Öffnen zurück (`window-state.ts` entscheidet).
 */
import { screen, type BrowserWindow } from 'electron'
import { asObject } from '../shared/as-object'
import { appData } from './app-data'
import { logError } from './logger'
import { APP_FILES } from './ports/app-data'
import { restoredState, type WindowState } from './window-state'

function readAll(): Record<string, unknown> {
  try {
    return asObject(appData().read(APP_FILES.windowState))
  } catch (error) {
    logError('window-state.read', error)
    return {}
  }
}

/** Was beim Öffnen der Umgebung `path` gilt. */
export function windowStateOf(path: string): WindowState {
  const workAreas = screen.getAllDisplays().map((display) => display.workArea)
  return restoredState(readAll()[path], workAreas)
}

/** Merkt sich die Lage, wenn das Fenster zugeht. Maximiert zählt die Lage davor. */
export function rememberWindowState(path: string, window: BrowserWindow): void {
  window.on('close', () => {
    const bounds = window.getNormalBounds()
    try {
      appData().update(APP_FILES.windowState, (current) => ({
        ...asObject(current),
        [path]: { ...bounds, maximized: window.isMaximized() }
      }))
    } catch (error) {
      logError('window-state.write', error)
    }
  })
}
