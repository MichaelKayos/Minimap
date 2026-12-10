/** Merkt sich in einer JSON-Datei, welche Umgebungen zuletzt geöffnet wurden. */
import { basename } from 'node:path'
import * as v from 'valibot'
import { asObject } from '../../shared/util/as-object'
import type { AbsolutePath } from '../../shared/brands'
import type { Environment, RecentEnvironment } from '../../shared/environment'
import { APP_FILES, type AppData } from '../ports/app-data'

/** In der Datei steht je Eintrag nur das, was sich nicht ableiten lässt. */
export type StoredEntry = v.InferOutput<typeof storedEntrySchema>

/** Ein Eintrag der Liste mit seinem Pfad als Marke (`AbsolutePath`, gesetzt beim Lesen). */
export type RecentEntry = RecentEnvironment & { path: AbsolutePath }

export function toEnvironment<P extends string>(path: P): Environment & { path: P } {
  // Die Wurzel „/“ hat keinen Ordnernamen.
  return { path, name: basename(path) || path }
}

/** Gespeichert, wie das Öffnen ihn aufgelöst hat (`realpath` in `open-environment.ts`): ein voller Pfad. */
const storedEntrySchema = v.object({ path: v.pipe(v.string(), v.brand('AbsolutePath')), openedAt: v.number() })

function entriesOf(stored: unknown): StoredEntry[] {
  const entries = asObject(stored)['entries']
  if (!Array.isArray(entries)) return []
  return entries.flatMap((entry) => {
    const parsed = v.safeParse(storedEntrySchema, entry)
    return parsed.success ? [parsed.output] : []
  })
}

function readEntries(data: AppData): StoredEntry[] {
  return entriesOf(data.read(APP_FILES.environments))
}

/** Neueste zuerst. */
export function listRecentEnvironments(data: AppData): RecentEntry[] {
  return readEntries(data)
    .sort((a, b) => b.openedAt - a.openedAt)
    .map(({ path, openedAt }) => ({ ...toEnvironment(path), openedAt }))
}

/** Gibt den entfernten Eintrag zurück: Nur er lässt sich danach zurückholen. */
export function forgetEnvironment(data: AppData, path: string): StoredEntry | undefined {
  // Ein unbekannter Pfad lässt die Datei unberührt, auch eine kaputte.
  if (!isRecentEnvironment(data, path)) return undefined
  let removed: StoredEntry | undefined
  data.update(APP_FILES.environments, (current) => {
    const entries = entriesOf(current)
    removed = entries.find((entry) => entry.path === path)
    return { entries: entries.filter((entry) => entry.path !== path) }
  })
  if (!removed) return undefined
  return { path: removed.path, openedAt: removed.openedAt }
}

/** Steht der Pfad in der Liste? Die Oberfläche darf nur solche Umgebungen öffnen, ohne Dialog. */
export function isRecentEnvironment(data: AppData, path: string): boolean {
  return readEntries(data).some((entry) => entry.path === path)
}

export function rememberEnvironment(data: AppData, path: string): void {
  data.update(APP_FILES.environments, (current) => ({
    entries: [{ path, openedAt: Date.now() }, ...entriesOf(current).filter((entry) => entry.path !== path)]
  }))
}

/** Nimmt einen eben entfernten Eintrag mit seiner Zeit zurück, außer er ist schon wieder da (U19). */
export function restoreEnvironment(data: AppData, entry: StoredEntry): void {
  if (isRecentEnvironment(data, entry.path)) return
  data.update(APP_FILES.environments, (current) => ({
    entries: [...entriesOf(current), { path: entry.path, openedAt: entry.openedAt }]
  }))
}

/** Markiert die Einträge, deren Ordner fehlt. Die Startseite zeigt sie mit Hinweis (U19). */
export function markMissing<E extends RecentEnvironment>(list: E[], isFolder: (path: string) => boolean): E[] {
  return list.map((environment) => (isFolder(environment.path) ? environment : { ...environment, missing: true }))
}
