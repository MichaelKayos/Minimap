/**
 * Alle Dateien einer Umgebung für die Suche nach Dateinamen, ohne Ausnahmen,
 * also auch in `.git` und `node_modules`. Gelesen werden nur Namen.
 */
import type { Dirent } from 'node:fs'
import { readdir, stat } from 'node:fs/promises'
import { join } from 'node:path'
import { childPath, MAX_SEARCH_FILES, type FileListChunk } from '../../shared/explorer'

/** So viele Ordner liest die App gleichzeitig. */
const PARALLEL_READS = 32
/** So viele Verweise eines Ordners prüft sie gleichzeitig. */
const PARALLEL_LINKS = 32
/** Spätestens nach dieser Zeit kommt, was bis dahin gefunden ist. */
const CHUNK_MS = 100
const CHUNK_FILES = 20_000

/**
 * Ein Verweis auf einen Ordner ist keine Datei. Jeder andere zählt, wie im Baum,
 * auch ohne Ziel oder mit einem Ziel außerhalb der Umgebung.
 */
async function isFolder(path: string): Promise<boolean> {
  return stat(path).then(
    (target) => target.isDirectory(),
    () => false
  )
}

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
  let chunk: string[] = []
  let count = 0
  let truncated = false
  let unreadable = 0
  let reportedAt = performance.now()

  for (let next = 0; next < folders.length && !truncated; ) {
    if (signal?.aborted) return
    const batch = folders.slice(next, next + PARALLEL_READS)
    next += batch.length
    const results = await Promise.all(batch.map((folder) => contentsOf(environmentPath, folder)))
    for (const found of results) {
      if (found.unreadable) unreadable++
      for (const subfolder of found.folders) folders.push(subfolder)
      for (const file of found.files) {
        if (count === limit) {
          truncated = true
          break
        }
        chunk.push(file)
        count++
      }
    }
    if (chunk.length >= CHUNK_FILES || performance.now() - reportedAt >= CHUNK_MS) {
      if (signal?.aborted) return
      report({ files: chunk, done: false, truncated: false, unreadable })
      chunk = []
      reportedAt = performance.now()
    }
  }
  if (signal?.aborted) return
  report({ files: chunk, done: true, truncated, unreadable })
}
