/**
 * Alle Dateien einer Umgebung für die Suche nach Dateinamen, ohne Ausnahmen,
 * also auch in `.git` und `node_modules`. Gelesen werden nur Namen.
 */
import type { Dirent } from 'node:fs'
import { readdir } from 'node:fs/promises'
import { join } from 'node:path'
import { childPath, MAX_SEARCH_FILES, type FileListChunk } from '../../shared/explorer'
import { isFolder, PARALLEL_READS } from '../folders'

/** So viele Verweise eines Ordners prüft sie gleichzeitig. */
const PARALLEL_LINKS = 32
/** Spätestens nach dieser Zeit kommt, was bis dahin gefunden ist. */
const CHUNK_MS = 100
const CHUNK_FILES = 20_000

/** Inzwischen gelöscht oder ersetzt. Dann fehlt nichts. */
const GONE = new Set(['ENOENT', 'ENOTDIR'])

interface Found {
  files: string[]
  folders: string[]
  /** Der Ordner ließ sich nicht lesen, etwa ohne Berechtigung. */
  unreadable?: boolean
}

async function contentsOf(root: string, folder: string): Promise<Found> {
  const found: Found = { files: [], folders: [] }
  let entries: Dirent[]
  try {
    entries = await readdir(join(root, folder), { withFileTypes: true })
  } catch (error) {
    found.unreadable = !GONE.has((error as NodeJS.ErrnoException).code ?? '')
    return found
  }
  const links: Dirent[] = []
  for (const entry of entries) {
    if (entry.isSymbolicLink()) links.push(entry)
    // Verweisen folgt die App nicht: Sie führen aus der Umgebung oder im Kreis.
    // Was in ihr liegt, findet sie an seiner eigenen Stelle.
    else if (entry.isDirectory()) found.folders.push(childPath(folder, entry.name))
    else found.files.push(childPath(folder, entry.name))
  }
  // Ein Verweis auf einen Ordner ist keine Datei. Jeder andere zählt, wie im
  // Baum, auch ohne Ziel oder mit einem Ziel außerhalb der Umgebung.
  for (let next = 0; next < links.length; next += PARALLEL_LINKS) {
    const batch = links.slice(next, next + PARALLEL_LINKS)
    const folders = await Promise.all(batch.map(({ name }) => isFolder(join(root, folder, name))))
    batch.forEach(({ name }, index) => {
      if (!folders[index]) found.files.push(childPath(folder, name))
    })
  }
  return found
}

/**
 * Meldet die Dateien in Stücken, relativ zur Umgebung, Ebene für Ebene: Bei
 * einer gekürzten Liste fehlen so die tiefsten. Das letzte Stück hat `done`.
 * Nach dem Abbrechen kommt keines mehr.
 */
export async function listFiles(
  environmentPath: string,
  report: (chunk: FileListChunk) => void,
  { limit = MAX_SEARCH_FILES, signal }: { limit?: number | undefined; signal?: AbortSignal | undefined } = {}
): Promise<void> {
  const folders = ['']
  const tally: Tally = { chunk: [], count: 0, truncated: false, unreadable: 0 }
  let reportedAt = performance.now()
  const due = (): boolean => tally.chunk.length >= CHUNK_FILES || performance.now() - reportedAt >= CHUNK_MS

  for (let next = 0; next < folders.length && !tally.truncated; ) {
    if (signal?.aborted) return
    const batch = folders.slice(next, next + PARALLEL_READS)
    next += batch.length
    const results = await Promise.all(batch.map((folder) => contentsOf(environmentPath, folder)))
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
function take(tally: Tally, found: Found, folders: string[], limit: number): void {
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
