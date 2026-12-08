/**
 * Dateien der Umgebung lesen (technik/71), mit `node:fs`. Die Pfade sind schon
 * aufgelöst und geprüft (`resolve.ts`).
 */
import { constants, type Stats } from 'node:fs'
import { lstat, open, readdir, stat as followStat, type FileHandle } from 'node:fs/promises'
import { openNoFollow } from './no-follow'
import type { FileStat, FolderEntry, ReadOptions, ReadResult } from '../../ports/environment-files'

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

export async function readBytes(target: string, maxBytes: number, options: ReadOptions = {}): Promise<ReadResult> {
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

export async function readText(target: string, maxBytes: number, options: Pick<ReadOptions, 'follow'> = {}): Promise<string | undefined> {
  const read = await readBytes(target, maxBytes, options)
  if (read.kind !== 'bytes' || read.data.includes(0)) return undefined
  try {
    // Eine Marke am Anfang bleibt Teil des Textes, damit Schreiben sie nicht verliert.
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(read.data)
  } catch {
    return undefined
  }
}

function kindOf(entry: { isFile(): boolean; isDirectory(): boolean; isSymbolicLink(): boolean }): FolderEntry['kind'] {
  if (entry.isSymbolicLink()) return 'link'
  if (entry.isDirectory()) return 'folder'
  return entry.isFile() ? 'file' : 'other'
}

export async function readDir(folder: string): Promise<FolderEntry[]> {
  const entries = await readdir(folder, { withFileTypes: true })
  return entries.map((entry) => ({ name: entry.name, kind: kindOf(entry) }))
}

const versionOf = (stats: Stats): string =>
  [stats.dev, stats.ino, stats.mode, stats.size, stats.mtimeMs, stats.ctimeMs].join(':')

export async function stat(target: string, options: { follow?: boolean } = {}): Promise<FileStat | undefined> {
  let stats: Stats
  try {
    stats = await (options.follow === false ? lstat(target) : followStat(target))
  } catch (error) {
    if (codeOf(error) === 'ENOENT') return undefined
    throw error
  }
  return { kind: kindOf(stats), size: stats.size, version: versionOf(stats) }
}
