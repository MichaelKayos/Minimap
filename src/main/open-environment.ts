/** Eine Umgebung öffnen: Ordner prüfen, Fenster zeigen, Öffnen merken. */
import { realpath, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { app, BrowserWindow, dialog } from 'electron'
import type { RecentEnvironment } from '../shared/environment'
import { listRecentEnvironments, rememberEnvironment, toEnvironment } from './recent-environments'
import { showEnvironmentWindow, updateStartWindow } from './windows'

const recentFilePath = (): string => join(app.getPath('userData'), 'environments.json')

export function recentEnvironments(): RecentEnvironment[] {
  return listRecentEnvironments(recentFilePath())
}

function showError(parent: BrowserWindow | null, message: string, error: unknown): void {
  const options = {
    type: 'error' as const,
    message,
    detail: error instanceof Error ? error.message : String(error)
  }
  void (parent ? dialog.showMessageBox(parent, options) : dialog.showMessageBox(options))
}

export async function openEnvironment(path: string, parent: BrowserWindow | null): Promise<void> {
  let resolved: string
  try {
    // Ein Ordner hat so nur einen Pfad, auch wenn ein Verweis auf ihn zeigt.
    resolved = await realpath(path)
    if (!(await stat(resolved)).isDirectory()) throw new Error(`Kein Ordner: ${path}`)
  } catch (error) {
    showError(parent, 'Dieser Ordner lässt sich nicht öffnen.', error)
    return
  }
  // Ab hier ohne `await`: Zwei schnelle Klicks ergeben nur ein Fenster.
  if (showEnvironmentWindow(toEnvironment(resolved)) === 'focused') return
  try {
    rememberEnvironment(recentFilePath(), resolved)
    updateStartWindow(recentEnvironments())
  } catch (error) {
    showError(parent, 'Die Liste der Umgebungen ließ sich nicht speichern.', error)
  }
}

export async function chooseEnvironment(parent: BrowserWindow | null): Promise<void> {
  const options = { properties: ['openDirectory' as const, 'createDirectory' as const] }
  const { canceled, filePaths } = await (parent
    ? dialog.showOpenDialog(parent, options)
    : dialog.showOpenDialog(options))
  const [path] = filePaths
  if (!canceled && path) await openEnvironment(path, parent)
}
