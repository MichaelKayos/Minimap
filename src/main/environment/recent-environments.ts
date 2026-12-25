import { basename } from 'node:path'
import type { AbsolutePath } from '../../shared/brands'
import type { Environment, RecentEnvironment } from '../../shared/environment'
import type { SandboxFacts } from '../../shared/sandbox/model'
import { sandboxName } from '../../shared/sandbox/name'
import type { RecentEnvironments } from '../ports/recents'

/** Ein Eintrag der Liste mit seinem Pfad als Marke (`AbsolutePath`, gesetzt beim Lesen). */
export type RecentEntry = RecentEnvironment & { path: AbsolutePath }

/** Eine Sandbox heißt nach ihrer Entstehung, in der Sprache der App (ADR 0048), jeder andere Ordner wie er selbst. */
export function toEnvironment<P extends string>(path: P, sandbox?: SandboxFacts): Environment & { path: P } {
  if (sandbox) return { path, name: sandboxName(sandbox.createdAt), sandbox: true }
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
    .map(({ path, openedAt, sandbox }) => ({ ...toEnvironment(path, sandbox), openedAt }))
}

/** Steht der Pfad in der Liste? Die Oberfläche darf nur solche Umgebungen öffnen, ohne Dialog. */
export function isRecentEnvironment(data: RecentEnvironments, path: string): boolean {
  return readEntries(data).some((entry) => entry.path === path)
}

/** Markiert die Einträge, deren Ordner fehlt. Die Startseite zeigt sie mit Hinweis (U19). */
export function markMissing<E extends RecentEnvironment>(list: E[], isFolder: (path: string) => boolean): E[] {
  return list.map((environment) => (isFolder(environment.path) ? environment : { ...environment, missing: true }))
}
