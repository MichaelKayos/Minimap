/**
 * Ob ein Eintrag zu denen gehört, die ein Agenten-Turn ohne Aufsicht nie ändert (agent-inbox/61). Die Liste steht in
 * `shared/local-agent/protected-entries.ts`; hier zählt auch, wohin Verweise führen und wie Windows einen Namen öffnet.
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import { PROTECTED_FILES, PROTECTED_FOLDERS } from '../../shared/local-agent/protected-entries'
import type { EnvironmentFiles } from '../ports/environment-files'
import { parentEntry, targetEntry } from './paths'

const FOLDERS = PROTECTED_FOLDERS.map((folder) => folder.split('/'))
const FILES: readonly string[] = PROTECTED_FILES

/** Ein Name, wie Windows ihn öffnet: ohne Groß und klein, ohne Punkte und Leerzeichen am Ende, ohne Datenstrom. */
const plainName = (name: string) =>
  name
    .toLowerCase()
    .replace(/:.*$/, '')
    .replace(/[. ]+$/, '')

/**
 * Der Anfang des Kurznamens, unter dem Windows einen langen Namen auch öffnet: `.git` ist auch `GIT~1`. Für Pfade aus
 * mehreren Namen reicht das Ziel (`isProtectedEntry`): Einen Kurznamen hat nur, was es schon gibt.
 */
const shortStart = (name: string) => name.replace(/^\./, '').replace(/\..*$/, '').slice(0, 6)
const SHORT = [...FOLDERS.flatMap((names) => (names.length === 1 ? names : [])), ...FILES].map(shortStart)
const isShort = (name: string) => /~\d/.test(name) && SHORT.includes(name.replace(/~\d.*$/, ''))

const startsWith = (names: readonly string[], start: readonly string[], at = 0): boolean =>
  start.every((name, index) => names[at + index] === name)

function isProtected(entry: string, hooks: readonly string[]): boolean {
  const names = entry.split('/').map(plainName)
  return (
    names.some((name, at) => isShort(name) || FOLDERS.some((folder) => startsWith(names, folder, at))) ||
    FILES.includes(names.at(-1) ?? '') ||
    hooks.some((folder) => startsWith(names, folder.split('/').map(plainName)))
  )
}

/** Ob `entry` geschützt ist, wie genannt oder am Ziel seiner Verweise; `hooks`: die Ordner aus `core.hooksPath`. */
export async function isProtectedEntry(
  files: Pick<EnvironmentFiles, 'resolve'>,
  folder: AbsolutePath,
  entry: EntryPath,
  hooks: readonly string[] = []
): Promise<boolean> {
  if (isProtected(entry, hooks)) return true
  const found = await files.resolve(folder, entry)
  // Fehlt schon der Ordner darüber, entscheidet der nächste, den es gibt: Er kann hinter einem Verweis geschützt sein.
  if (found.kind === 'unreachable' && found.reason === 'missing' && entry.includes('/'))
    return isProtectedEntry(files, folder, parentEntry(entry), hooks)
  if (found.kind !== 'entry' && found.kind !== 'absent') return false
  const target = targetEntry(folder, found.kind === 'entry' ? found.target : found.path)
  return target !== undefined && isProtected(target, hooks)
}
