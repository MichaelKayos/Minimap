/** Merkt sich in einer JSON-Datei, welche Umgebungen zuletzt geöffnet wurden. */
import { basename } from 'node:path'
import type { Environment, RecentEnvironment } from '../shared/environment'
import { readJsonFile, writeJsonFile } from './json-file'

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

function readEntries(file: string): StoredEntry[] {
  const data = readJsonFile(file)
  return Array.isArray(data) ? data.filter(isStoredEntry) : []
}

/** Neueste zuerst. */
export function listRecentEnvironments(file: string): RecentEnvironment[] {
  return readEntries(file)
    .sort((a, b) => b.openedAt - a.openedAt)
    .map(({ path, openedAt }) => ({ ...toEnvironment(path), openedAt }))
}

/** Gibt den entfernten Eintrag zurück: Nur er lässt sich danach zurückholen. */
export function forgetEnvironment(file: string, path: string): StoredEntry | undefined {
  const entries = readEntries(file)
  const removed = entries.find((entry) => entry.path === path)
  if (!removed) return undefined
  writeJsonFile(file, entries.filter((entry) => entry.path !== path))
  return { path: removed.path, openedAt: removed.openedAt }
}

/** Steht der Pfad in der Liste? Die Oberfläche darf nur solche Umgebungen öffnen, ohne Dialog. */
export function isRecentEnvironment(file: string, path: string): boolean {
  return readEntries(file).some((entry) => entry.path === path)
}

export function rememberEnvironment(file: string, path: string): void {
  const entries: StoredEntry[] = [
    { path, openedAt: Date.now() },
    ...readEntries(file).filter((entry) => entry.path !== path)
  ]
  writeJsonFile(file, entries)
}

/** Nimmt einen eben entfernten Eintrag mit seiner Zeit zurück, außer er ist schon wieder da (U19). */
export function restoreEnvironment(file: string, entry: StoredEntry): void {
  const entries = readEntries(file)
  if (entries.some(({ path }) => path === entry.path)) return
  writeJsonFile(file, [...entries, { path: entry.path, openedAt: entry.openedAt }])
}

/** Markiert die Einträge, deren Ordner fehlt. Die Startseite zeigt sie mit Hinweis (U19). */
export function markMissing(list: RecentEnvironment[], isFolder: (path: string) => boolean): RecentEnvironment[] {
  return list.map((environment) => (isFolder(environment.path) ? environment : { ...environment, missing: true }))
}
