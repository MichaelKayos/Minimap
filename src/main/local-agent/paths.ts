/**
 * Ein Pfad vom Modell als Eintrag im Arbeitsordner (G4). Hier nur die Form: relativ, mit `/`, ohne `..`; ein
 * absoluter Pfad zählt nur, wenn er im Arbeitsordner beginnt. Ob das Ziel nach dem Auflösen aller Verweise dort
 * liegt, prüft der Datei-Port bei jedem Aufruf selbst (`resolve` in `adapters/node-files/resolve.ts`).
 */
import { ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { relativePath } from '../../shared/workflow/paths'

const slashed = (value: string): string => value.trim().replace(/\\/g, '/')

/** Der Eintrag zu `value`; `''` und `.` sind der Arbeitsordner selbst, nur mit `allowRoot`. */
export function entryOf(
  folder: AbsolutePath,
  value: string,
  allowRoot: boolean
): EntryPath | Refused<'outside' | 'not-a-file'> {
  let path = slashed(value)
  const base = slashed(folder).replace(/\/+$/, '')
  if (path === base) path = ''
  else if (path.startsWith(`${base}/`)) path = path.slice(base.length + 1)
  if (path === '.' || path === './') path = ''
  const entry = relativePath(path, allowRoot)
  if (entry !== undefined) return entry
  return path.replace(/^(\.\/)+/, '').replace(/\/+$/, '') === '' ? { reason: 'not-a-file' } : { reason: 'outside' }
}

/** Der Ordner über einem Eintrag. */
export const parentEntry = (entry: EntryPath): EntryPath =>
  entry.includes('/') ? (entry.slice(0, entry.lastIndexOf('/')) as EntryPath) : ROOT_ENTRY
