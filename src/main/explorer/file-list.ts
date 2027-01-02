/**
 * Alle Dateien einer Umgebung für die Suche nach Dateinamen. Nur der Besitzer sieht auch `.git`.
 * Gelesen werden nur Namen.
 */
import { join } from 'node:path'
import { isOwner } from '../../shared/agent-api/caller'
import { projectFileView, type PathCaller } from '../ports/data-folder'
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { MAX_SEARCH_FILES, type FileListChunk } from '../../shared/explorer'
import type { EnvironmentFiles, FileReason } from '../ports/environment-files'
import { PARALLEL_READS } from '../environment'
import { listWithLinks } from './entries'

/** Spätestens nach dieser Zeit kommt, was bis dahin gefunden ist. */
const CHUNK_MS = 100
/** Der Puffer am Tor fasst ein MiB. Platz für die Hülle und weitere Stücke lassen, auch bei langen Pfaden. */
const CHUNK_BYTES = 256 * 1024

/** Inzwischen gelöscht oder ersetzt (auch durch einen Verweis). Dann fehlt nichts. */
const GONE: readonly FileReason[] = ['missing', 'not-a-file', 'outside']

interface Found {
  files: EntryPath[]
  folders: EntryPath[]
  /** Der Ordner ließ sich nicht lesen, etwa ohne Berechtigung. */
  unreadable?: boolean | undefined
}

interface ListOptions {
  /** Für wen die Liste bestimmt ist. Auch der Name eines Verweises in den Datenordner bleibt verborgen. */
  viewer?: PathCaller
  limit?: number | undefined
  wait?: (() => Promise<void>) | undefined
  /** Diese Ordner bleiben ungelesen. */
  skip?: ((folder: EntryPath) => boolean) | undefined
  signal?: AbortSignal | undefined
}

async function contentsOf(
  files: EnvironmentFiles,
  environmentPath: AbsolutePath,
  folder: EntryPath,
  signal: AbortSignal | undefined,
  hiddenLink: ((entry: EntryPath) => Promise<boolean>) | undefined
): Promise<Found> {
  const found: Found = { files: [], folders: [] }
  const entries = await listWithLinks(files, environmentPath, folder)
  if (!Array.isArray(entries)) {
    found.unreadable = !GONE.includes(entries.reason)
    return found
  }
  for (const { name, kind, link } of entries) {
    if (signal?.aborted) return found
    const entry = childEntry(folder, name)
    if (entry === undefined) continue
    // Der geschützte Datei-Port zeigt Verweise in den Datenordner wie solche nach außen.
    if (kind === 'link' && hiddenLink && (await hiddenLink(entry))) continue
    // Verweisen folgt die App nicht: Sie führen aus der Umgebung oder im Kreis.
    // Was in ihr liegt, findet sie an seiner eigenen Stelle.
    if (kind === 'folder') found.folders.push(entry)
    // Ein Verweis auf einen Ordner ist keine Datei. Jeder andere zählt, wie im
    // Baum, auch ohne Ziel oder mit einem Ziel außerhalb der Umgebung.
    else if (typeof link !== 'object' || link.kind !== 'folder') found.files.push(entry)
  }
  return found
}

/** Ein Verweis kann einen ansonsten verborgenen Namen verraten. */
function reader(files: EnvironmentFiles, environmentPath: AbsolutePath, signal?: AbortSignal, viewer?: PathCaller) {
  const seen = viewer ? projectFileView(files, viewer) : files
  const rule = seen.dataFolder
  const hiddenLink =
    viewer && !isOwner(viewer) && rule
      ? (entry: EntryPath) => rule.closed(join(environmentPath, entry), viewer)
      : undefined
  return (folder: EntryPath) => contentsOf(seen, environmentPath, folder, signal, hiddenLink)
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
  { limit = MAX_SEARCH_FILES, skip, signal, viewer, wait }: ListOptions = {}
): Promise<void> {
  const read = reader(files, environmentPath, signal, viewer)
  const folders = [ROOT_ENTRY]
  const tally: Tally = { count: 0, truncated: false, unreadable: 0 }
  let reportedAt = performance.now()
  let chunk: string[] = []
  let bytes = 0
  async function flush(): Promise<void> {
    report({ files: chunk, done: false, truncated: false, unreadable: tally.unreadable })
    chunk = []
    bytes = 0
    // Auch ein einzelner großer Ordner ergibt viele Stücke. Das Tor muss dazwischen ausliefern können.
    if (wait && !signal?.aborted) await wait()
    await new Promise<void>((resolve) => setImmediate(resolve))
    reportedAt = performance.now()
  }

  async function append(names: Iterable<string>): Promise<void> {
    for (const file of names) {
      const size = Buffer.byteLength(JSON.stringify(file)) + 1
      if (chunk.length && bytes + size > CHUNK_BYTES) {
        await flush()
        if (signal?.aborted) return
      }
      chunk.push(file)
      bytes += size
    }
  }

  for (let next = 0; next < folders.length && !tally.truncated;) {
    if (signal?.aborted) return
    const batch = folders.slice(next, next + PARALLEL_READS)
    next += batch.length
    const results = await Promise.all(batch.map(read))
    if (signal?.aborted) return
    for (const found of results) {
      await append(take(tally, found, folders, limit, skip))
      if (signal?.aborted) return
    }
    if (performance.now() - reportedAt >= CHUNK_MS) await flush()
  }
  if (signal?.aborted) return
  report({ files: chunk, done: true, truncated: tally.truncated, unreadable: tally.unreadable })
}

/** Was `listFiles` bisher gefunden hat. */
interface Tally {
  count: number
  truncated: boolean
  unreadable: number
}

/**
 * Nimmt den Inhalt eines Ordners auf: seine Ordner zum Lesen später, seine Dateien bis zur
 * Obergrenze. Ist sie erreicht, zählen unlesbare Ordner und neue Ordner trotzdem noch.
 */
function* take(
  tally: Tally,
  found: Found,
  folders: EntryPath[],
  limit: number,
  skip: ListOptions['skip']
): Generator<EntryPath> {
  if (found.unreadable) tally.unreadable++
  for (const subfolder of found.folders) if (!skip?.(subfolder)) folders.push(subfolder)
  for (const file of found.files) {
    if (tally.count === limit) {
      tally.truncated = true
      return
    }
    tally.count++
    yield file
  }
}
