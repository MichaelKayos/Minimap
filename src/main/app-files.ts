/**
 * Die Ordner und Angaben der App an einer Stelle: Nutzerdaten, Protokolle,
 * Ordner der App, Version, Paketstatus und Laufzeit. `app/compose.ts` legt sie
 * einmal beim Start aus den Angaben der Hülle an und reicht sie weiter; kein
 * Modul fragt dafür Electron.
 */
import { join } from 'node:path'

interface AppInfo {
  version: string
  packaged: boolean
  /** Die Version der Laufzeit (Electron), die „Über Minimap“ nennt. */
  runtime: string
}

interface AppFolders extends AppInfo {
  userData: string
  logs: string
  /** Der Ordner der App selbst (`app.getAppPath()`), etwa für `build/icon.png` beim Entwickeln. */
  appPath: string
}

export function createAppFiles(folders: AppFolders) {
  const { userData, logs, appPath, version, packaged, runtime } = folders
  return {
    /** Der Pfad einer Datei oder eines Ordners im Nutzerdatenordner. */
    file: (name: string): string => join(userData, name),
    /** Der Pfad einer Datei im Ordner der App selbst. */
    bundled: (...parts: string[]): string => join(appPath, ...parts),
    /** Der Ordner der Protokolle. */
    logFolder: (): string => logs,
    info: (): AppInfo => ({ version, packaged, runtime })
  }
}

/** Die Ordner und Angaben, wie `createAppFiles` sie anlegt. */
export type AppFiles = ReturnType<typeof createAppFiles>
