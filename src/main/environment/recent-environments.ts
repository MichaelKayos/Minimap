import { basename } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import type { Environment, RecentEnvironment } from '../../shared/environment'
import type { RecentEnvironments } from '../ports/recents'

/** Ein Eintrag der Liste mit seinem Pfad als Marke (`AbsolutePath`, gesetzt beim Lesen). */
export type RecentEntry = RecentEnvironment & { path: AbsolutePath }

export function toEnvironment<P extends string>(path: P): Environment & { path: P } {
  // Die Wurzel „/“ hat keinen Ordnernamen.
  return { path, name: basename(path) || path }
}

function readEntries(data: RecentEnvironments) {
  const read = data.list()
  return 'reason' in read ? [] : read.value
}
/** Neueste zuerst. */
export function listRecentEnvironments(data: RecentEnvironments): RecentEntry[] {
  return readEntries(data)
    .sort((a, b) => b.openedAt - a.openedAt)
    .map(({ path, openedAt }) => ({ ...toEnvironment(path), openedAt }))
}

/** Steht der Pfad in der Liste? Die Oberfläche darf nur solche Umgebungen öffnen, ohne Dialog. */
export function isRecentEnvironment(data: RecentEnvironments, path: string): boolean {
  return readEntries(data).some((entry) => entry.path === path)
}

/** Markiert die Einträge, deren Ordner fehlt. Die Startseite zeigt sie mit Hinweis (U19). */
export function markMissing<E extends RecentEnvironment>(list: E[], isFolder: (path: string) => boolean): E[] {
  return list.map((environment) => (isFolder(environment.path) ? environment : { ...environment, missing: true }))
}
