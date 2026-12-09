/**
 * Dateien der Umgebung lesen (technik/71), mit `node:fs`. Die Pfade sind schon
 * aufgelöst und geprüft (`resolve.ts`).
 */
import { constants } from 'node:fs'
import { open, readdir, stat, type FileHandle } from 'node:fs/promises'
import { join } from 'node:path'
import { openNoFollow } from './no-follow'
import { linkTarget } from './resolve'
import type { EntryKind, FolderEntry } from '../../ports/environment-files'

/**
 * Was beim Lesen herauskommt. `bytes`: höchstens so viele, wie verlangt;
 * `size` ist die Größe beim Öffnen. Sonst: es fehlt (`missing`), ist ein Ordner
 * (`folder`), keine normale Datei (`notFile`, etwa eine Pipe oder ein Verweis
 * ohne `follow`), zu groß (`tooLarge`, nur bei `whole`) oder nicht lesbar.
 */
export type ReadResult =
  | { kind: 'bytes'; data: Uint8Array; size: number }
  | { kind: 'missing' | 'folder' | 'notFile' | 'tooLarge' | 'unreadable' }

interface ReadOptions {
  /**
   * `whole` (Vorgabe): die ganze Datei, sonst `tooLarge`. `start`: höchstens
   * `maxBytes` vom Anfang, auch wenn die Datei größer ist.
   */
  mode?: 'whole' | 'start' | undefined
  /**
   * Einem Verweis am letzten Glied folgen. Ohne (Vorgabe) öffnet das Lesen
   * einen Verweis nicht: Das Ziel ist schon aufgelöst, und wird es jetzt zum
   * Verweis, könnte er nach außen führen. Nur für Dateien außerhalb der Umgebung.
   */
  follow?: boolean | undefined
}

const codeOf = (error: unknown): string | undefined => (error as NodeJS.ErrnoException | undefined)?.code

/** So viel liest die App auf einmal, wenn die Datei größer ist als gedacht. */
const CHUNK_BYTES = 64 * 1024

/** Höchstens `limit` Bytes vom Anfang; der Puffer wächst erst, wenn die Datei es tut. */
async function readUpTo(file: FileHandle, expected: number, limit: number): Promise<Uint8Array> {
  let buffer = new Uint8Array(Math.min(limit, expected))
  let filled = 0
  while (filled < limit) {
    if (filled === buffer.length) {
      const grown = new Uint8Array(Math.min(limit, buffer.length + CHUNK_BYTES))
      grown.set(buffer)
      buffer = grown
    }
    const { bytesRead } = await file.read(buffer, filled, buffer.length - filled, filled)
    if (!bytesRead) break
    filled += bytesRead
  }
  return buffer.subarray(0, filled)
}

export async function readBytesAt(target: string, maxBytes: number, options: ReadOptions = {}): Promise<ReadResult> {
  const whole = (options.mode ?? 'whole') === 'whole'
  // Ohne `O_NONBLOCK` wartete das Öffnen einer Pipe auf einen Schreiber.
  const flags = constants.O_RDONLY | (constants.O_NONBLOCK ?? 0)
  let file: FileHandle | undefined
  try {
    file = await (options.follow ? open(target, flags) : openNoFollow(target, flags))
    const stats = await file.stat()
    if (stats.isDirectory()) return { kind: 'folder' }
    // Aus einer Pipe oder einem Gerät liest die App nicht.
    if (!stats.isFile()) return { kind: 'notFile' }
    if (whole && stats.size > maxBytes) return { kind: 'tooLarge' }
    // Eins mehr: Die Datei kann inzwischen gewachsen sein.
    const data = await readUpTo(file, stats.size + 1, whole ? maxBytes + 1 : maxBytes)
    if (whole && data.length > maxBytes) return { kind: 'tooLarge' }
    return { kind: 'bytes', data, size: stats.size }
  } catch (error) {
    return { kind: codeOf(error) === 'ENOENT' ? 'missing' : 'unreadable' }
  } finally {
    await file?.close().catch(() => undefined)
  }
}

/** Text in UTF-8 ohne Nullbyte, sonst `undefined`. Eine Marke am Anfang bleibt Teil des Textes, damit Schreiben sie nicht verliert. */
export function decodeText(data: Uint8Array): string | undefined {
  if (data.includes(0)) return undefined
  try {
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(data)
  } catch {
    return undefined
  }
}

export async function readTextAt(target: string, maxBytes: number, options: Pick<ReadOptions, 'follow'> = {}): Promise<string | undefined> {
  const read = await readBytesAt(target, maxBytes, options)
  return read.kind === 'bytes' ? decodeText(read.data) : undefined
}

export function kindOf(entry: { isFile(): boolean; isDirectory(): boolean; isSymbolicLink(): boolean }): EntryKind {
  if (entry.isSymbolicLink()) return 'link'
  if (entry.isDirectory()) return 'folder'
  return entry.isFile() ? 'file' : 'other'
}

/** So viele Verweise eines Ordners prüft die App gleichzeitig. */
const PARALLEL_LINKS = 32

/** Die Einträge von `folder`; mit `environment` steht bei jedem Verweis, wohin er zeigt. */
export async function readDir(folder: string, environment?: string): Promise<FolderEntry[]> {
  const found = await readdir(folder, { withFileTypes: true })
  const entries: FolderEntry[] = found.map((entry) => ({ name: entry.name, kind: kindOf(entry) }))
  if (environment === undefined) return entries
  const links = entries.filter(({ kind }) => kind === 'link')
  for (let next = 0; next < links.length; next += PARALLEL_LINKS) {
    const batch = links.slice(next, next + PARALLEL_LINKS)
    const targets = await Promise.all(batch.map(({ name }) => linkTarget(environment, join(folder, name))))
    batch.forEach((link, index) => {
      link.link = targets[index]
    })
  }
  return entries
}

/** Ob an `path` ein Ordner liegt, auch über einen Verweis. Was sich nicht lesen lässt, ist keiner. */
export const folderAt = (path: string): Promise<boolean> =>
  stat(path).then(
    (info) => info.isDirectory(),
    () => false
  )
