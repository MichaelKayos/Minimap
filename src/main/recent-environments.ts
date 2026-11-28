/** Merkt sich in einer JSON-Datei, welche Umgebungen zuletzt geöffnet wurden. */
import { mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs'
import { basename, dirname } from 'node:path'
import type { Environment, RecentEnvironment } from '../shared/environment'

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

// Alle Zugriffe laufen synchron, damit sich zwei Änderungen nicht überholen.
function readEntries(file: string): StoredEntry[] {
  let text: string
  try {
    text = readFileSync(file, 'utf8')
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') return []
    // Nicht lesbar heißt nicht leer: sonst würde die Liste überschrieben.
    throw error
  }
  try {
    const data: unknown = JSON.parse(text)
    return Array.isArray(data) ? data.filter(isStoredEntry) : []
  } catch {
    return []
  }
}

/** Neueste zuerst. */
export function listRecentEnvironments(file: string): RecentEnvironment[] {
  return readEntries(file)
    .sort((a, b) => b.openedAt - a.openedAt)
    .map(({ path, openedAt }) => ({ ...toEnvironment(path), openedAt }))
}

export function rememberEnvironment(file: string, path: string): void {
  const entries: StoredEntry[] = [
    { path, openedAt: Date.now() },
    ...readEntries(file).filter((entry) => entry.path !== path)
  ]
  mkdirSync(dirname(file), { recursive: true })
  // Erst daneben schreiben: Ein Abbruch lässt die alte Liste heil.
  const draft = `${file}.tmp`
  writeFileSync(draft, JSON.stringify(entries, null, 2))
  renameSync(draft, file)
}
