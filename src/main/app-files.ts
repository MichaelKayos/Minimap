/**
 * Die Ordner und Angaben der App an einer Stelle: Nutzerdaten, Protokolle,
 * Ordner der App, Version, Paketstatus und Laufzeit. `app/compose.ts` setzt sie einmal beim
 * Start (`initAppFiles`); alle anderen Module fragen hier, statt Electron zu fragen.
 */
import { join } from 'node:path'

interface AppInfo {
  version: string
  packaged: boolean
  /** Die Version der Laufzeit (Electron), die „Über Minimap“ nennt. */
  runtime: string
}

interface AppFilesInit extends AppInfo {
  userData: string
  logs: string
  /** Der Ordner der App selbst (`app.getAppPath()`), etwa für `build/icon.png` beim Entwickeln. */
  appPath: string
}

let state: AppFilesInit | undefined

/** Einmal beim Start, bevor das Protokoll beginnt. Tests setzen es je Fall neu. */
export function initAppFiles(init: AppFilesInit): void {
  state = init
}

function initialised(): AppFilesInit {
  if (!state) throw new Error('initAppFiles fehlt.')
  return state
}

/** Der Pfad einer Datei oder eines Ordners im Nutzerdatenordner. */
export const appFile = (name: string): string => join(initialised().userData, name)

/** Der Pfad einer Datei im Ordner der App selbst. */
export const bundledFile = (...parts: string[]): string => join(initialised().appPath, ...parts)

/** Der Ordner der Protokolle. */
export const logFolder = (): string => initialised().logs

export const appInfo = (): AppInfo => {
  const { version, packaged, runtime } = initialised()
  return { version, packaged, runtime }
}
