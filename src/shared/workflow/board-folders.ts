/**
 * Der Ordnergang des Boards, ohne Dateisystem: Auflistungen hinein, Bereiche
 * (im Code `Feature`) und Ticketdateien heraus. Das Board (`src/main/workflow/read.ts`)
 * und `npm run ueberblick` (`scripts/ueberblick/lesen.ts`) lesen nach dieser Regel.
 * Das Modul bleibt ohne Import des Katalogs der Texte (`src/shared/i18n/`), damit
 * ein Bündel für ein Skript klein bleibt (geteilte-domaene/15, ein Test prüft es).
 */
import type { EntryPath } from '../brands'
import { ISSUE_FILE, ticketLocation } from './markdown'
import { relativePath } from './paths'

/** Der Ordner der Ideen im Basisordner (ADR 0036); er ist kein Bereich. */
const IDEAS_FOLDER = 'ideen'

/** Ein Ticket im Basisordner, relativ zur Umgebung; `undefined`, wenn `path` keines ist. */
export function ticketTarget(root: string, path: string): EntryPath | undefined {
  const relative = relativePath(path)
  if (!relative || !relative.startsWith(`${root}/`) || !ticketLocation(relative)) return undefined
  if (relative.split('/').length !== root.split('/').length + 3) return undefined
  return relative
}

/** Ist `name` ein einzelner Ordnername, wie er im Basisordner liegt (kein Pfad)? */
export const isFolderName = (name: string): boolean => relativePath(name) === name && !name.includes('/')

/** Unterordner und Dateien eines Ordners, ohne versteckte Einträge; Verweise zählen zu beiden (der Port prüft sie beim Lesen). */
export function visibleEntries(entries: readonly { name: string; kind: string }[]): {
  folders: string[]
  files: string[]
} {
  const visible = entries.filter(({ name }) => !name.startsWith('.'))
  return {
    folders: visible
      .filter(({ kind }) => kind === 'folder' || kind === 'link')
      .map(({ name }) => name)
      .sort(),
    files: visible
      .filter(({ kind }) => kind === 'file' || kind === 'link')
      .map(({ name }) => name)
      .sort()
  }
}

/** Die Ordner im Basisordner, die ein Bereich sein können; ob sie es sind, sagt `featureShape` nach ihrer Auflistung. */
export const areaFolders = (base: { folders: readonly string[] }): string[] =>
  base.folders.filter((name) => name !== IDEAS_FOLDER)

/** Was im Feature-Ordner liegt; `undefined`, wenn er kein Feature ist (ohne `spec.md`, `map.md` und `issues/`). */
export function featureShape(
  entries: { folders: readonly string[]; files: readonly string[] },
  issueEntries: { files: string[] } | undefined
): { hasSpec: boolean; hasMap: boolean; issueEntries: { files: string[] } | undefined } | undefined {
  const hasSpec = entries.files.includes('spec.md')
  const hasMap = entries.files.includes('map.md')
  if (!hasSpec && !hasMap && !issueEntries) return undefined
  return { hasSpec, hasMap, issueEntries }
}

/** Die Ticketdateien (`NN-slug.md`) aus der Auflistung von `issues/`; leer ohne den Ordner. */
export const ticketFiles = (issueEntries: { files: readonly string[] } | undefined): string[] =>
  (issueEntries?.files ?? []).filter((name) => ISSUE_FILE.test(name))
