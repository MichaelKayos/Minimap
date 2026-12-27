/**
 * Einen Ordner auf ein anderes Laufwerk kopieren und die Kopie prüfen (ADR 0048). Nicht `cp`: Es lässt sich nicht
 * abbrechen, prüft nichts und legt Junctions nicht wieder als Junctions an. Die Quelle wird nur gelesen.
 */
import { createHash } from 'node:crypto'
import {
  chmod,
  copyFile,
  lstat,
  mkdir,
  open,
  readdir,
  readlink,
  stat,
  symlink,
  utimes,
  type FileHandle
} from 'node:fs/promises'
import { constants, type BigIntStats } from 'node:fs'
import { isAbsolute, join } from 'node:path'
import { platform } from '../platform'
import { mounted, refused } from './discard-folder'

const isWindows = platform.id === 'win32'

/** Weniger als die vier Fäden von Node für Dateien: Große Kopien halten sonst jeden anderen Zugriff der App auf. */
const COPIES_AT_ONCE = 3
const LOOKS_AT_ONCE = 16
const BLOCK_BYTES = 256 * 1024

/** Die Schritte, die ein Test nachstellt. */
interface Steps {
  copyFile(from: string, to: string): Promise<void>
}

type Found = { kind: 'link'; target: string } | { kind: 'file' | 'folder'; stats: BigIntStats }

/** Führt `run` in Gruppen aus. Scheitert eines, wartet es auf die übrigen der Gruppe: Danach schreibt niemand mehr. */
async function inGroups<T, R>(items: readonly T[], size: number, run: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = []
  for (let index = 0; index < items.length; index += size) {
    const settled = await Promise.allSettled(items.slice(index, index + size).map(run))
    for (const one of settled) {
      if (one.status === 'rejected') throw one.reason
      results.push(one.value)
    }
  }
  return results
}

/** Windows hängt an das Ziel einer Junction je nach Programm ein `\`; es ist dasselbe Ziel. */
const targetOf = async (path: string): Promise<string> => {
  const target = await readlink(path)
  return isWindows && !/^[a-z]:\\$/i.test(target) ? target.replace(/\\+$/, '') : target
}

/** Was unter dem Pfad liegt, ohne einem Verweis zu folgen. Eine Pipe oder ein Gerät lässt sich nicht kopieren. */
async function look(path: string): Promise<Found> {
  const stats = await lstat(path, { bigint: true })
  if (stats.isSymbolicLink()) return { kind: 'link', target: await targetOf(path) }
  if (stats.isFile()) return { kind: 'file', stats }
  if (stats.isDirectory()) return { kind: 'folder', stats }
  throw new Error(`${path}: special`)
}

/** Wie `look`, aber nie in ein eingehängtes Laufwerk hinein: Beim Löschen der Quelle bliebe es auch liegen. */
async function lookWithin(path: string, device: bigint): Promise<Found> {
  const found = await look(path)
  if (found.kind === 'folder' && (await mounted(path, device))) throw new Error(`${path}: mounted`)
  return found
}

const deviceOf = async (path: string): Promise<bigint> => (await lstat(path, { bigint: true })).dev

/**
 * Windows unterscheidet Junctions und Verweise auf Ordner und Dateien, Node nennt nur „Verweis“. Ein voller Pfad auf
 * einem Laufwerk wird eine Junction: Die braucht keine besonderen Rechte.
 */
async function linkLike(from: string, to: string, target: string): Promise<void> {
  if (!isWindows) return symlink(target, to)
  const isFolder = await stat(from).then(
    (found) => found.isDirectory(),
    () => undefined
  )
  const local = isAbsolute(target) && !target.startsWith('\\\\')
  if (isFolder !== false && local) return symlink(target, to, 'junction')
  return symlink(target, to, isFolder ? 'dir' : 'file')
}

/** Rechte und Zeiten, soweit das Ziel sie kennt: Manches Laufwerk hat keine. */
async function keepTraits(path: string, { mode, atimeNs, mtimeNs }: BigIntStats): Promise<void> {
  if (!isWindows) await chmod(path, Number(mode) & 0o777).catch(() => {})
  await utimes(path, Number(atimeNs) / 1e9, Number(mtimeNs) / 1e9).catch(() => {})
}

/** Füllt den Puffer, solange die Datei etwas hergibt; wie viele Bytes darin stehen. */
async function fill(file: FileHandle, buffer: Buffer): Promise<number> {
  let filled = 0
  while (filled < buffer.length) {
    const { bytesRead } = await file.read(buffer, filled, buffer.length - filled)
    if (bytesRead === 0) break
    filled += bytesRead
  }
  return filled
}

async function sameContent(a: string, b: string, signal: AbortSignal): Promise<boolean> {
  await using left = await open(a)
  await using right = await open(b)
  const [one, other] = [Buffer.allocUnsafe(BLOCK_BYTES), Buffer.allocUnsafe(BLOCK_BYTES)]
  for (;;) {
    signal.throwIfAborted()
    const [read, expected] = await Promise.all([fill(left, one), fill(right, other)])
    if (read !== expected || !one.subarray(0, read).equals(other.subarray(0, read))) return false
    if (read < BLOCK_BYTES) return true
  }
}

/** Ob zwei Einträge gleich sind: Ziel des Verweises, Inhalt der Datei oder die Namen im Ordner. */
async function isLike(a: string, one: Found, b: string, other: Found, signal: AbortSignal): Promise<boolean> {
  if (one.kind === 'link') return other.kind === 'link' && one.target === other.target
  if (other.kind !== one.kind) return false
  if (one.kind === 'file') return one.stats.size === other.stats.size && sameContent(a, b, signal)
  const [names, others] = await Promise.all([readdir(a), readdir(b)])
  return names.sort().join('\0') === others.sort().join('\0')
}

/**
 * Ein Kennzeichen für alles im Ordner: Namen, Größen, Änderungszeiten und Ziele der Verweise. Der Name des Ordners
 * selbst zählt nicht. Wirft, wenn sich etwas nicht lesen lässt.
 */
export async function folderStamp(folder: string, signal?: AbortSignal): Promise<string> {
  const device = await deviceOf(folder)
  const hash = createHash('sha256')
  const add = (name: string, found: Found) => {
    const { stats } = found.kind === 'file' ? found : { stats: undefined }
    const target = found.kind === 'link' ? found.target : ''
    hash.update(`${JSON.stringify([name, found.kind, target, `${stats?.size}`, `${stats?.mtimeNs}`])}\n`)
  }
  async function inside(path: string, name: string): Promise<void> {
    signal?.throwIfAborted()
    const names = (await readdir(path)).sort()
    const all = await inGroups(
      names,
      LOOKS_AT_ONCE,
      async (one) => [one, await lookWithin(join(path, one), device)] as const
    )
    for (const [one, found] of all) add(`${name}/${one}`, found)
    for (const [one, found] of all) if (found.kind === 'folder') await inside(join(path, one), `${name}/${one}`)
  }
  const root = await lookWithin(folder, device)
  add('', root)
  if (root.kind === 'folder') await inside(folder, '')
  return hash.digest('hex')
}

/**
 * Kopiert `from` nach `to`, das es noch nicht gibt, und vergleicht danach jeden Eintrag und jeden Inhalt. `stamp`: der
 * Stand der Quelle (`folderStamp`), der jetzt auch in der Kopie liegt. Änderte sich die Quelle währenddessen, ist das
 * `failed`. Bei jedem Grund bleibt liegen, was schon kopiert ist; das räumt der Aufrufer weg.
 */
export async function copyFolder(
  from: string,
  to: string,
  signal: AbortSignal,
  { copyFile: copyOne = (a, b) => copyFile(a, b, constants.COPYFILE_EXCL) }: Partial<Steps> = {}
): Promise<{ stamp: string } | { reason: 'stopped' } | ReturnType<typeof refused>> {
  async function copyEntry(source: string, target: string, device: bigint): Promise<void> {
    signal.throwIfAborted()
    const found = await lookWithin(source, device)
    if (found.kind === 'link') return linkLike(source, target, found.target)
    if (found.kind === 'file') await copyOne(source, target)
    else {
      await mkdir(target)
      const entries = await readdir(source, { withFileTypes: true })
      const each = (names: typeof entries, size: number) =>
        inGroups(names, size, ({ name }) => copyEntry(join(source, name), join(target, name), device))
      await each(
        entries.filter((entry) => !entry.isDirectory()),
        COPIES_AT_ONCE
      )
      // Ordner nacheinander, wie beim Löschen: So bleibt die Zahl der Griffe klein.
      await each(
        entries.filter((entry) => entry.isDirectory()),
        1
      )
    }
    await keepTraits(target, found.stats)
  }

  async function check(source: string, target: string): Promise<void> {
    signal.throwIfAborted()
    const [wanted, copied] = await Promise.all([look(source), look(target)])
    if (!(await isLike(source, wanted, target, copied, signal))) throw new Error(`${target}: differs`)
    if (wanted.kind !== 'folder') return
    await inGroups(await readdir(source), 1, (name) => check(join(source, name), join(target, name)))
  }

  try {
    const stamp = await folderStamp(from, signal)
    await copyEntry(from, to, await deviceOf(from))
    await check(from, to)
    if ((await folderStamp(from, signal)) !== stamp) throw new Error(`${from}: changed`)
    return { stamp }
  } catch (error) {
    return signal.aborted ? { reason: 'stopped' } : refused(error)
  }
}
