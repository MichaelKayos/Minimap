/**
 * Alle Dateien einer Umgebung für die Suche nach Dateinamen, ohne Ausnahmen,
 * also auch in `.git` und `node_modules`. Gelesen werden nur Namen.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { MAX_SEARCH_FILES, type FileListChunk } from '../../shared/explorer'
import type { EnvironmentFiles, FileReason } from '../ports/environment-files'
import { PARALLEL_READS } from '../environment'
import { listWithLinks } from './entries'

/** Spätestens nach dieser Zeit kommt, was bis dahin gefunden ist. */
const CHUNK_MS = 100
const CHUNK_FILES = 20_000

/** Inzwischen gelöscht oder ersetzt (auch durch einen Verweis). Dann fehlt nichts. */
const GONE: readonly FileReason[] = ['missing', 'not-a-file', 'outside']

interface Found {
  files: EntryPath[]
  folders: EntryPath[]
  /** Der Ordner ließ sich nicht lesen, etwa ohne Berechtigung. */
  unreadable?: boolean
}

async function contentsOf(files: EnvironmentFiles, environmentPath: AbsolutePath, folder: EntryPath): Promise<Found> {
  const found: Found = { files: [], folders: [] }
  const entries = await listWithLinks(files, environmentPath, folder)
  if (!Array.isArray(entries)) {
    found.unreadable = !GONE.includes(entries.reason)
    return found
  }
  for (const { name, kind, link } of entries) {
    const entry = childEntry(folder, name)
    if (entry === undefined) continue
    // Verweisen folgt die App nicht: Sie führen aus der Umgebung oder im Kreis.
    // Was in ihr liegt, findet sie an seiner eigenen Stelle.
    if (kind === 'folder') found.folders.push(entry)
    // Ein Verweis auf einen Ordner ist keine Datei. Jeder andere zählt, wie im
    // Baum, auch ohne Ziel oder mit einem Ziel außerhalb der Umgebung.
    else if (typeof link !== 'object' || link.kind !== 'folder') found.files.push(entry)
  }
  return found
}

/**
 * Meldet die Dateien in Stücken, relativ zur Umgebung, Ebene für Ebene: Bei
 * einer gekürzten Liste fehlen so die tiefsten. Das letzte Stück hat `done`.
 * Nach dem Abbrechen kommt keines mehr.
 */
export async function listFiles(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  report: (chunk: FileListChunk) => void,
  { limit = MAX_SEARCH_FILES, signal }: { limit?: number | undefined; signal?: AbortSignal | undefined } = {}
): Promise<void> {
  const folders = [ROOT_ENTRY]
  const tally: Tally = { chunk: [], count: 0, truncated: false, unreadable: 0 }
  let reportedAt = performance.now()
  const due = (): boolean => tally.chunk.length >= CHUNK_FILES || performance.now() - reportedAt >= CHUNK_MS

  for (let next = 0; next < folders.length && !tally.truncated;) {
    if (signal?.aborted) return
    const batch = folders.slice(next, next + PARALLEL_READS)
    next += batch.length
    const results = await Promise.all(batch.map((folder) => contentsOf(files, environmentPath, folder)))
    for (const found of results) take(tally, found, folders, limit)
    if (due()) {
      if (signal?.aborted) return
      report({ files: tally.chunk, done: false, truncated: false, unreadable: tally.unreadable })
      tally.chunk = []
      reportedAt = performance.now()
    }
  }
  if (signal?.aborted) return
  report({ files: tally.chunk, done: true, truncated: tally.truncated, unreadable: tally.unreadable })
}

/** Was `listFiles` bisher gefunden hat; `chunk` ist noch nicht gemeldet. */
interface Tally {
  chunk: string[]
  count: number
  truncated: boolean
  unreadable: number
}

/**
 * Nimmt den Inhalt eines Ordners auf: seine Ordner zum Lesen später, seine Dateien bis zur
 * Obergrenze. Ist sie erreicht, zählen unlesbare Ordner und neue Ordner trotzdem noch.
 */
function take(tally: Tally, found: Found, folders: EntryPath[], limit: number): void {
  if (found.unreadable) tally.unreadable++
  for (const subfolder of found.folders) folders.push(subfolder)
  for (const file of found.files) {
    if (tally.count === limit) {
      tally.truncated = true
      return
    }
    tally.chunk.push(file)
    tally.count++
  }
}
