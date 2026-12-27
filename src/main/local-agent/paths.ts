/**
 * Ein Pfad vom Modell als Eintrag im Arbeitsordner (G4). Hier nur die Form: relativ mit `/` oder absolut, wenn er im
 * Arbeitsordner beginnt, unter Windows ohne Groß und klein (`c:\` wie `C:\`). `.` und `..` sind aufgelöst, bevor
 * jemand urteilt: `src/../plan.md` liegt drinnen, nur was wirklich hinausführt, ist `outside`. Ob das Ziel nach dem
 * Auflösen aller Verweise dort liegt, prüft der Datei-Port bei jedem Aufruf selbst (`resolve` in
 * `adapters/node-files/resolve.ts`).
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { entryInside, type PathPlatform } from '../../shared/path-containment'
import { entryNamesAllowed } from '../../shared/workflow/paths'
import type { ToolContext } from '../ports/local-tools'

/**
 * Die Pfadregeln für den Arbeitsordner, an seiner Form erkannt: Laufwerk oder UNC-Freigabe heißt Windows, sonst
 * `posix`. Für die Form eines Pfads vom Modell (`entryOf`) gleichen sich Linux und macOS; macOS vergleicht Namen aber
 * nach NFC (`containsPath`), das berücksichtigt `targetEntry`.
 */
export const pathRulesOf = (folder: string): PathPlatform => (/^([A-Za-z]:[\\/]|\\\\)/.test(folder) ? 'win32' : 'posix')

/** Ein Pfad mit eigener Wurzel: `/…`, unter Windows auch ein Laufwerk (`c:a.md` zählt von dessen Ordner) oder UNC. */
const isRooted = (path: string, platform: PathPlatform): boolean =>
  platform === 'win32' ? /^(?:[\\/]|[a-z]:)/i.test(path) : path.startsWith('/')

/** Die Namen eines relativen Pfads ohne `.` und `..`; `undefined`, wenn er über den Anfang hinausführt. */
function plainNames(path: string): string[] | undefined {
  const names: string[] = []
  for (const name of path.split(/[\\/]/)) {
    if (name === '' || name === '.') continue
    if (name !== '..') names.push(name)
    else if (names.pop() === undefined) return undefined
  }
  return names
}

/**
 * Der Eintrag zu `value`; `''` und `.` sind der Arbeitsordner selbst, nur mit `allowRoot`. `alias`: derselbe Ordner in
 * der Schreibung, unter der ihn der Auftrag nennt, etwa über einen Verweis. Ein Name, den Windows nicht kennt (`a:b.md`,
 * `*.ts`), ist dort eine ungültige Eingabe, anderswo ein gewöhnlicher Name.
 */
export function entryOf(
  folder: AbsolutePath,
  value: string,
  allowRoot: boolean,
  platform: PathPlatform = pathRulesOf(folder),
  alias?: AbsolutePath
): EntryPath | Refused<'outside' | 'not-a-file' | 'invalid-input'> {
  const path = value.trim()
  const rooted = isRooted(path, platform)
  // Auch `../projekt/a.md` bleibt drinnen; das zeigt erst der volle Pfad.
  const names = rooted ? undefined : plainNames(path)
  const full = rooted ? path : `${folder}/${path.replaceAll('\\', '/')}`
  const inside =
    names?.join('/') ?? entryInside(folder, full, platform) ?? (rooted && alias && entryInside(alias, path, platform))
  if (typeof inside !== 'string') return { reason: 'outside' }
  if (inside === '') return allowRoot ? ROOT_ENTRY : { reason: 'not-a-file' }
  if (inside.includes('\0') || !entryNamesAllowed(inside, platform)) return { reason: 'invalid-input' }
  return childEntry(ROOT_ENTRY, ...inside.split('/')) ?? { reason: 'invalid-input' }
}

/** Der Eintrag zu einem Pfad des Modells im Lauf `context`. */
export const entryIn = ({ folder, alias }: Pick<ToolContext, 'folder' | 'alias'>, path: string, allowRoot = false) =>
  entryOf(folder, path, allowRoot, undefined, alias)

/** Der Ordner über einem Eintrag. */
export const parentEntry = (entry: EntryPath): EntryPath =>
  entry.includes('/') ? (entry.slice(0, entry.lastIndexOf('/')) as EntryPath) : ROOT_ENTRY

/**
 * Wo `target`, ein Pfad nach `realpath`, im Arbeitsordner liegt, als Eintrag in der Schreibung von `target`; `''` für
 * den Arbeitsordner selbst. Ohne Laufwerk vergleicht er nach NFC wie macOS (`containsPath` mit `darwin`): Dort gibt
 * `realpath` die Schreibung der Platte (oft NFD), der Arbeitsordner kann NFC sein. Unter Linux schadet das nicht: Ob
 * `target` darin liegt, prüfte der Datei-Port schon nach den Regeln des Systems (`resolve`); hier entsteht nur der
 * Eintrag, und der behält die Schreibung des Ziels, damit ripgrep ihn findet.
 */
export function targetEntry(folder: string, target: string): string | undefined {
  if (pathRulesOf(folder) === 'win32') return entryInside(folder, target, 'win32')
  const entry = entryInside(folder, target, 'darwin')
  if (!entry) return entry
  const parts = target.split('/').filter((part) => part !== '')
  return parts.slice(-entry.split('/').length).join('/')
}
