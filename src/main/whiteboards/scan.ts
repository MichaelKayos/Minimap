/**
 * Findet die Boards eines Bereichs, für „Whiteboard öffnen“ und für die Bibliothek (gemeinsames-system.md,
 * Entscheidung 4): jede `*.canvas` unter der
 * Wurzel, an ihrem Ort, ohne sie zu verschieben oder zu lesen. Verweisen folgt
 * die Suche nicht (sie führen hinaus oder im Kreis). Ausgelassen werden
 * `node_modules` und verborgene Ordner außer `.minimap`. Die Suche hat Grenzen;
 * sie liest mehrere Ordner zugleich, wertet sie aber der Reihe nach aus. Wer eine Grenze erreicht, bekommt `truncated`. Den Speicherort neuer Boards findet sie
 * immer.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { isCanvasName } from '../../shared/whiteboard/file-name'
import { isInFolder, samePath } from '../../shared/whiteboard/path-match'
import { PARALLEL_READS } from '../environment'
import type { EnvironmentFiles } from '../ports/environment-files'

type Files = Pick<EnvironmentFiles, 'list'>

/** So viele Boards und Ordner nimmt die Suche höchstens. */
const MAX_BOARDS = 2_000
const MAX_FOLDERS = 10_000

const skipped = (name: string): boolean => name === 'node_modules' || (name.startsWith('.') && name !== '.minimap')

interface FoundBoards {
  paths: EntryPath[]
  truncated: boolean
}

/** Ein Ordner der Suche; durch einen `passage` führt nur der Weg zum Speicherort, seine Dateien zählen nicht. */
interface Folder {
  entry: EntryPath
  passage?: true
}

interface Found {
  paths: EntryPath[]
  folders: Folder[]
}

/** Ob der Speicherort `entry` ist (`there`) oder darunter liegt. */
function towards(location: EntryPath | undefined, entry: EntryPath): 'there' | 'on-the-way' | undefined {
  if (location === undefined) return undefined
  if (samePath(location, entry)) return 'there'
  return isInFolder(entry, location) ? 'on-the-way' : undefined
}

type Listed = Awaited<ReturnType<Files['list']>>
type Entry = Exclude<Listed, { reason: unknown }>[number]

/** Der Ordner auf dem Weg zum Speicherort oder er selbst; `passage`, wenn die Suche ihn sonst ausließe. */
function wayTo(location: EntryPath | undefined, entry: EntryPath, { name, kind }: Entry, inPassage: boolean) {
  const way = kind === 'file' ? undefined : towards(location, entry)
  if (!way) return undefined
  const passage = way === 'on-the-way' && (inPassage || kind === 'link' || skipped(name))
  return passage ? { entry, passage } : { entry }
}

/** Nimmt aus einem Ordner die Boards und die Unterordner für die weitere Suche. */
function collect(entries: Listed, folder: Folder, location: EntryPath | undefined, found: Found): void {
  if (!Array.isArray(entries)) return
  const inPassage = folder.passage === true
  for (const one of entries) {
    const entry = childEntry(folder.entry, one.name)
    if (entry === undefined) continue
    const way = wayTo(location, entry, one, inPassage)
    // Der Speicherort kommt zuerst dran: Auch eine Suche, die an ihre Grenze stößt, zeigt seine Boards.
    if (way) found.folders.unshift(way)
    else if (!inPassage) sortIn(found, entry, one)
  }
}

/** Ein Eintrag abseits des Wegs zum Speicherort: ein Ordner für die Suche, ein Board oder nichts davon. */
function sortIn(found: Found, entry: EntryPath, { name, kind }: Entry): void {
  if (kind === 'folder' && !skipped(name)) found.folders.push({ entry })
  else if (kind === 'file' && isCanvasName(name)) found.paths.push(entry)
}

/**
 * Die Canvas-Dateien unter `root`, sortiert; eine fehlende Wurzel hat keine. `location` ist der Speicherort neuer
 * Boards: Er wird immer durchsucht, auch verborgen oder hinter einem Verweis, sonst verschwände ein eben angelegtes.
 */
export async function findBoards(files: Files, root: AbsolutePath, location?: EntryPath): Promise<FoundBoards> {
  const found: Found = { paths: [], folders: [{ entry: ROOT_ENTRY }] }
  let visited = 0
  /** Was schon gelesen wird: der Ordner, der dran ist, und die nächsten in der Schlange. */
  const reading = new Map<EntryPath, ReturnType<Files['list']>>()
  const readAhead = (): void => {
    for (const { entry } of found.folders.slice(0, PARALLEL_READS))
      if (!reading.has(entry)) reading.set(entry, files.list(root, entry))
  }
  while (visited < MAX_FOLDERS && found.paths.length < MAX_BOARDS) {
    readAhead()
    const folder = found.folders.shift()
    const entries = folder && (await reading.get(folder.entry))
    if (!entries) break
    reading.delete(folder.entry)
    visited++
    collect(entries, folder, location, found)
  }
  const truncated = found.folders.length > 0 || found.paths.length > MAX_BOARDS
  return { paths: found.paths.slice(0, MAX_BOARDS).sort(), truncated }
}
