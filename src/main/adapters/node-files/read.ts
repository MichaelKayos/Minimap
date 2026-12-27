/**
 * Dateien der Umgebung lesen (architecture/37), mit `node:fs`. Die Pfade sind schon
 * aufgelöst und geprüft (`resolve.ts`).
 */
import { constants } from 'node:fs'
import { lstat, open, readdir, stat, type FileHandle } from 'node:fs/promises'
import { join } from 'node:path'
import { decodeText } from '../../../shared/text-shape'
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

export async function readTextAt(
  target: string,
  maxBytes: number,
  options: Pick<ReadOptions, 'follow'> = {}
): Promise<string | undefined> {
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

/**
 * So lange nach einer Änderung gilt der Stempel einer Datei nicht (architecture/22).
 * Die Zeitstempel der Dateisysteme sind grob: ext4 und APFS zählen Nanosekunden,
 * aber der Kern setzt sie nach einem Takt von einigen Millisekunden; NTFS rechnet
 * in 100 ns, ändert die Zeit einer offenen Datei aber erst beim Schließen; HFS+
 * kennt Sekunden, FAT zwei. Zwei Änderungen im selben Takt mit gleicher Größe
 * hätten denselben Stempel. Wie bei Git („racy“): Was jünger ist, bekommt
 * keinen Stempel und wird gelesen, bis es zur Ruhe gekommen ist. Eine Zeit in
 * der Zukunft (Uhren, Netzlaufwerk) zählt als jung.
 */
export const STAMP_SETTLE_MS = 3_000

/** Der Stempel einer Datei, oder `undefined`, solange er nicht trägt (`STAMP_SETTLE_MS`). */
async function stampOf(path: string, now: number): Promise<string | undefined> {
  const { dev, ino, mode, size, mtimeNs, ctimeNs } = await lstat(path, { bigint: true })
  const changedMs = Number((mtimeNs > ctimeNs ? mtimeNs : ctimeNs) / 1_000_000n)
  if (now - changedMs < STAMP_SETTLE_MS) return undefined
  return [dev, ino, mode, size, mtimeNs, ctimeNs].join(':')
}

/** Die Einträge von `folder`; mit `environment` steht bei jedem Verweis, wohin er zeigt, mit `stamps` bei jeder Datei ihr Stempel. */
export async function readDir(
  folder: string,
  options: { environment?: string | undefined; stamps?: boolean | undefined } = {}
): Promise<FolderEntry[]> {
  const found = await readdir(folder, { withFileTypes: true })
  const entries: FolderEntry[] = found.map((entry) => ({ name: entry.name, kind: kindOf(entry) }))
  const { environment, stamps } = options
  if (stamps) await stampFiles(folder, entries)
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

/** Setzt den Stempel jeder Datei in `entries`, je `PARALLEL_LINKS` zugleich; was sich nicht lesen lässt, bleibt ohne. */
async function stampFiles(folder: string, entries: FolderEntry[]): Promise<void> {
  const files = entries.filter(({ kind }) => kind === 'file')
  const now = Date.now()
  for (let next = 0; next < files.length; next += PARALLEL_LINKS) {
    const batch = files.slice(next, next + PARALLEL_LINKS)
    const stamps = await Promise.all(batch.map(({ name }) => stampOf(join(folder, name), now).catch(() => undefined)))
    batch.forEach((file, index) => {
      file.stamp = stamps[index]
    })
  }
}

/** Ob an `path` ein Ordner liegt, auch über einen Verweis. Was sich nicht lesen lässt, ist keiner. */
export const folderAt = (path: string): Promise<boolean> =>
  stat(path).then(
    (info) => info.isDirectory(),
    () => false
  )
