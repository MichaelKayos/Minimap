/**
 * Merkt Größe, Lage und „maximiert“ je Umgebung in `userData/window-state.json`
 * und gibt sie beim nächsten Öffnen zurück (`window-state.ts` entscheidet).
 */
import { join } from 'node:path'
import { app, screen, type BrowserWindow } from 'electron'
import { asObject, readJsonFile, writeJsonFile } from './json-file'
import { logError } from './logger'
import { restoredState, type WindowState } from './window-state'

const stateFilePath = (): string => join(app.getPath('userData'), 'window-state.json')

function readAll(): Record<string, unknown> {
  try {
    return asObject(readJsonFile(stateFilePath()))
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
      writeJsonFile(stateFilePath(), { ...readAll(), [path]: { ...bounds, maximized: window.isMaximized() } })
    } catch (error) {
      logError('window-state.write', error)
    }
  })
}
