/** Merkt sich in einer JSON-Datei, welche Umgebungen zuletzt geöffnet wurden. */
import { basename } from 'node:path'
import type { Environment, RecentEnvironment } from '../shared/environment'
import { APP_FILES, type AppData } from './ports/app-data'

/** In der Datei steht je Eintrag nur das, was sich nicht ableiten lässt. */
type StoredEntry = Pick<RecentEnvironment, 'path' | 'openedAt'>

export function toEnvironment(path: string): Environment {
  // Die Wurzel „/“ hat keinen Ordnernamen.
  return { path, name: basename(path) || path }
}

function isStoredEntry(value: unknown): value is StoredEntry {
  const entry = value as Partial<StoredEntry> | null
  return typeof entry?.path === 'string' && typeof entry.openedAt === 'number'
}

function readEntries(data: AppData): StoredEntry[] {
  const stored = data.read(APP_FILES.environments)
  return Array.isArray(stored) ? stored.filter(isStoredEntry) : []
}

/** Neueste zuerst. */
export function listRecentEnvironments(data: AppData): RecentEnvironment[] {
  return readEntries(data)
    .sort((a, b) => b.openedAt - a.openedAt)
    .map(({ path, openedAt }) => ({ ...toEnvironment(path), openedAt }))
}

/** Gibt den entfernten Eintrag zurück: Nur er lässt sich danach zurückholen. */
export function forgetEnvironment(data: AppData, path: string): StoredEntry | undefined {
  const entries = readEntries(data)
  const removed = entries.find((entry) => entry.path === path)
  if (!removed) return undefined
  data.replace(APP_FILES.environments, entries.filter((entry) => entry.path !== path))
  return { path: removed.path, openedAt: removed.openedAt }
}

/** Steht der Pfad in der Liste? Die Oberfläche darf nur solche Umgebungen öffnen, ohne Dialog. */
export function isRecentEnvironment(data: AppData, path: string): boolean {
  return readEntries(data).some((entry) => entry.path === path)
}

export function rememberEnvironment(data: AppData, path: string): void {
  const entries: StoredEntry[] = [
    { path, openedAt: Date.now() },
    ...readEntries(data).filter((entry) => entry.path !== path)
  ]
  data.replace(APP_FILES.environments, entries)
}

/** Nimmt einen eben entfernten Eintrag mit seiner Zeit zurück, außer er ist schon wieder da (U19). */
export function restoreEnvironment(data: AppData, entry: StoredEntry): void {
  const entries = readEntries(data)
  if (entries.some(({ path }) => path === entry.path)) return
  data.replace(APP_FILES.environments, [...entries, { path: entry.path, openedAt: entry.openedAt }])
}

/** Markiert die Einträge, deren Ordner fehlt. Die Startseite zeigt sie mit Hinweis (U19). */
export function markMissing(list: RecentEnvironment[], isFolder: (path: string) => boolean): RecentEnvironment[] {
  return list.map((environment) => (isFolder(environment.path) ? environment : { ...environment, missing: true }))
}
