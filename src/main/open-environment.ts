/**
 * Eine Umgebung öffnen: Ordner prüfen, Fenster zeigen, Öffnen merken und das
 * Fenster schließen, von dem man kommt.
 */
import { constants } from 'node:fs'
import { access, realpath, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { app, dialog, type BrowserWindow } from 'electron'
import type { RecentEnvironment } from '../shared/environment'
import { isFolderNow } from './folders'
import { detailOf, showNotice } from './window-notice'
import { messages } from '../shared/i18n/current'
import {
  forgetEnvironment,
  isRecentEnvironment,
  listRecentEnvironments,
  markMissing,
  rememberEnvironment,
  restoreEnvironment,
  toEnvironment
} from './recent-environments'
import { showEnvironmentWindow, updateStartWindow } from './windows'

const recentFilePath = (): string => join(app.getPath('userData'), 'environments.json')

/** Mit Hinweis an jedem Eintrag, dessen Ordner fehlt (U19). */
export function recentEnvironments(): RecentEnvironment[] {
  return markMissing(listRecentEnvironments(recentFilePath()), isFolderNow)
}

/** Eben entfernte Einträge mit ihrer Zeit. Nur sie lassen sich zurückholen. */
const forgotten = new Map<string, number>()

/** Nimmt die Umgebung aus der Liste. Die Startseite zeigt danach die neue Liste. */
export function forgetRecentEnvironment(path: string): void {
  const removed = forgetEnvironment(recentFilePath(), path)
  if (removed) forgotten.set(removed.path, removed.openedAt)
  updateStartWindow(recentEnvironments())
}

/**
 * Holt einen eben entfernten Eintrag zurück (U19). Pfad und Zeit kommen aus dem
 * Hauptprozess, nicht aus der Oberfläche: Sie kann so keinen fremden Pfad in die
 * Liste schreiben, den die App danach bei jedem Start prüft.
 */
export function restoreRecentEnvironment(entry: { path: string }): void {
  const openedAt = forgotten.get(entry.path)
  if (openedAt === undefined) return
  forgotten.delete(entry.path)
  restoreEnvironment(recentFilePath(), { path: entry.path, openedAt })
  updateStartWindow(recentEnvironments())
}

/**
 * Öffnet einen Eintrag der Liste. Pfade, die nicht in der Liste stehen, öffnet
 * die Oberfläche nicht: Neue Ordner kommen nur über den Dialog. Fehlt sein Ordner
 * inzwischen, zeigt die Startseite das an der Karte, ohne System-Dialog (U19).
 */
export async function openRecentEnvironment(path: string, origin: BrowserWindow | null): Promise<void> {
  if (!isRecentEnvironment(recentFilePath(), path)) return
  if (!isFolderNow(path)) {
    updateStartWindow(recentEnvironments())
    return
  }
  await openEnvironment(path, origin)
}

/**
 * Wie `openRecentEnvironment`, für den Umschalter der Titelzeile: Das fragende
 * Fenster bleibt offen. Fehlt der Ordner, sagt das ein Hinweis in ihm; die
 * Startseite ist ja nicht zu sehen.
 */
export async function openRecentEnvironmentBeside(path: string, origin: BrowserWindow | null): Promise<void> {
  if (!isRecentEnvironment(recentFilePath(), path)) return
  await openEnvironment(path, origin, { keepOrigin: true })
}

/** Als Hinweis im Fenster, solange es offen ist (U8); ohne Fenster als Dialog. */
function showError(parent: BrowserWindow | null, message: string, error: unknown): void {
  showNotice(parent, { message, detail: detailOf(error) })
}

/**
 * `origin` ist das Fenster, von dem man kommt, die Startseite oder eine
 * Umgebung. Es schließt sich, sobald das Fenster der gewählten Umgebung da ist.
 * Seine Sessions laufen weiter: Mit ihm enden nur seine `attach`-Prozesse.
 * Mit `keepOrigin` bleibt es offen und wird auch nicht gefragt (Umschalter der
 * Titelzeile, app-rahmen/29): Es schließt dann nichts, also fragt auch nichts.
 */
export async function openEnvironment(
  path: string,
  origin: BrowserWindow | null,
  { keepOrigin = false }: { keepOrigin?: boolean } = {}
): Promise<void> {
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
  if (!keepOrigin && origin && !origin.isDestroyed()) origin.close()
  // An dem Fenster, das bleibt.
  if (notSaved) {
    showError(window, messages().dialogs.environment.notSaved, notSaved.error)
  }
}

/** Fenster, deren Ordnerauswahl noch läuft. */
const choosing = new Set<BrowserWindow | null>()

/** Je Fenster gibt es nur eine Ordnerauswahl, auch nach einem Doppelklick. */
export async function chooseEnvironment(origin: BrowserWindow | null, keepOrigin = false): Promise<void> {
  if (choosing.has(origin)) return
  choosing.add(origin)
  try {
    const options = { properties: ['openDirectory' as const, 'createDirectory' as const] }
    const { canceled, filePaths } = await (origin
      ? dialog.showOpenDialog(origin, options)
      : dialog.showOpenDialog(options))
    const [path] = filePaths
    if (!canceled && path) await openEnvironment(path, origin, { keepOrigin })
  } finally {
    choosing.delete(origin)
  }
}

/** Wie `chooseEnvironment`; das fragende Fenster bleibt offen (app-rahmen/29). */
export const chooseEnvironmentBeside = (origin: BrowserWindow | null): Promise<void> => chooseEnvironment(origin, true)
