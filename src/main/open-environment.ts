/**
 * Eine Umgebung öffnen: Ordner prüfen, Fenster zeigen, Öffnen merken und das
 * Fenster schließen, von dem man kommt.
 */
import { constants, statSync } from 'node:fs'
import { access, realpath, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { app, dialog, type BrowserWindow } from 'electron'
import type { RecentEnvironment } from '../shared/environment'
import { showMessage } from './message-box'
import { messages } from './messages'
import {
  forgetEnvironment,
  listRecentEnvironments,
  markMissing,
  rememberEnvironment,
  restoreEnvironment,
  toEnvironment
} from './recent-environments'
import { showEnvironmentWindow, updateStartWindow } from './windows'

const recentFilePath = (): string => join(app.getPath('userData'), 'environments.json')

function isFolder(path: string): boolean {
  try {
    return statSync(path).isDirectory()
  } catch {
    return false
  }
}

/** Mit Hinweis an jedem Eintrag, dessen Ordner fehlt (U19). */
export function recentEnvironments(): RecentEnvironment[] {
  return markMissing(listRecentEnvironments(recentFilePath()), isFolder)
}

/** Nimmt die Umgebung aus der Liste. Die Startseite zeigt danach die neue Liste. */
export function forgetRecentEnvironment(path: string): void {
  forgetEnvironment(recentFilePath(), path)
  updateStartWindow(recentEnvironments())
}

export function restoreRecentEnvironment(entry: { path: string; openedAt: number }): void {
  restoreEnvironment(recentFilePath(), entry)
  updateStartWindow(recentEnvironments())
}

/**
 * Öffnet einen Eintrag der Liste. Fehlt sein Ordner inzwischen, zeigt die
 * Startseite das an der Karte, ohne System-Dialog (U19).
 */
export async function openRecentEnvironment(path: string, origin: BrowserWindow | null): Promise<void> {
  if (!isFolder(path)) {
    updateStartWindow(recentEnvironments())
    return
  }
  await openEnvironment(path, origin)
}

/** Über dem Fenster, solange es offen ist. */
function showError(parent: BrowserWindow | null, message: string, error: unknown): void {
  void showMessage(parent?.isDestroyed() ? null : parent, {
    type: 'error',
    message,
    detail: error instanceof Error ? error.message : String(error)
  })
}

/**
 * `origin` ist das Fenster, von dem man kommt, die Startseite oder eine
 * Umgebung. Es schließt sich, sobald das Fenster der gewählten Umgebung da ist.
 * Seine Sessions laufen weiter: Mit ihm enden nur seine `attach`-Prozesse.
 */
export async function openEnvironment(path: string, origin: BrowserWindow | null): Promise<void> {
  let resolved: string
  try {
    // Ein Ordner hat so nur einen Pfad, auch wenn ein Verweis auf ihn zeigt.
    resolved = await realpath(path)
    if (!(await stat(resolved)).isDirectory()) throw new Error(messages().dialogs.environment.notAFolder(path))
    // Ohne diese Rechte bliebe der Explorer leer.
    await access(resolved, constants.R_OK | constants.X_OK)
  } catch (error) {
    showError(origin, messages().dialogs.environment.cannotOpen, error)
    return
  }
  // Ab hier ohne `await`: Zwei schnelle Klicks ergeben nur ein Fenster.
  const { window, opened } = showEnvironmentWindow(toEnvironment(resolved))
  // Der Ordner des eigenen Fensters: Es bleibt, wie es ist.
  if (window === origin) return
  let notSaved: { error: unknown } | undefined
  if (opened) {
    try {
      rememberEnvironment(recentFilePath(), resolved)
      updateStartWindow(recentEnvironments())
    } catch (error) {
      notSaved = { error }
    }
  }
  // Erst jetzt, wo das Ziel da ist. Ein Doppelklick kann es schon geschlossen haben.
  if (origin && !origin.isDestroyed()) origin.close()
  // An dem Fenster, das bleibt.
  if (notSaved) {
    showError(window, messages().dialogs.environment.notSaved, notSaved.error)
  }
}

/** Fenster, deren Ordnerauswahl noch läuft. */
const choosing = new Set<BrowserWindow | null>()

/** Je Fenster gibt es nur eine Ordnerauswahl, auch nach einem Doppelklick. */
export async function chooseEnvironment(origin: BrowserWindow | null): Promise<void> {
  if (choosing.has(origin)) return
  choosing.add(origin)
  try {
    const options = { properties: ['openDirectory' as const, 'createDirectory' as const] }
    const { canceled, filePaths } = await (origin
      ? dialog.showOpenDialog(origin, options)
      : dialog.showOpenDialog(options))
    const [path] = filePaths
    if (!canceled && path) await openEnvironment(path, origin)
  } finally {
    choosing.delete(origin)
  }
}
