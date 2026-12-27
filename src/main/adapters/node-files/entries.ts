/**
 * Die Einträge einer Umgebung lesen und schreiben (architecture/52): Jeder Aufruf
 * nimmt Umgebung und relativen Eintrag, löst ihn auf (`resolve.ts`), prüft,
 * dass er in der Umgebung liegt, und benutzt genau dieses Ziel. Fehler werden
 * hier zu Gründen (`FileReason`); Codes und Meldungen des Systems bleiben hier.
 */
import { randomBytes } from 'node:crypto'
import { constants, type Stats } from 'node:fs'
import { access, link, lstat, readdir, readlink, rename, stat as statOf, symlink, unlink } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type {
  BytesRefusal,
  EntryKind,
  EntryStat,
  FileBytes,
  FolderEntry,
  ReadTextResult,
  ReadLinesResult,
  Refused,
  TextOptions,
  WriteExpectation,
  Resolved,
  WriteTextResult
} from '../../ports/environment-files'
import { decodeText } from '../../../shared/text-shape'
import { kindOf, readBytesAt, readDir, type ReadResult } from './read'
import { LINES_BYTES, readLinesAt } from './read-lines'
import { sha256OfBytes, sha256OfText } from '../node-hash'
import { platform } from '../platform'
import { checkReference, resolve } from './resolve'
import {
  codeOf,
  createExclusiveAt,
  locked,
  makeFolderAt,
  marked,
  removeAt,
  removeEmptyFolderAt,
  writeUnlocked
} from './write'

/** So groß darf ein Text ohne `maxBytes` sein. */
const TEXT_BYTES = 1_000_000

/** Der Grund zu einem Fehler des Systems. */
function reasonOf(error: unknown): Refused {
  switch (codeOf(error)) {
    case 'ENOENT':
      return { reason: 'missing' }
    case 'EEXIST':
      return { reason: 'exists' }
    case 'EISDIR':
    case 'ENOTDIR':
      return { reason: 'not-a-file' }
    // Unter Windows heißt `EPERM` meist, dass ein anderes Programm die Datei hält; sonst fehlen Rechte.
    case 'EPERM':
      return { reason: platform.id === 'win32' ? 'locked' : 'denied' }
    case 'EBUSY':
      return { reason: 'locked' }
    case 'EACCES':
      return { reason: 'denied' }
    case 'ENOSPC':
      return { reason: 'no-space' }
    case 'EROFS':
      return { reason: 'read-only' }
    case undefined:
    default:
      return { reason: 'failed' }
  }
}

/** Führt `run` aus; was es wirft, wird zum Grund. */
async function caught<T>(run: () => Promise<T>): Promise<T | Refused> {
  try {
    return await run()
  } catch (error) {
    return reasonOf(error)
  }
}

/** Der Grund zu einem Ergebnis von `resolve` ohne vorhandenen Eintrag. */
function notThere(found: Exclude<Resolved, { kind: 'entry' | 'link' }>): Refused<'missing' | 'outside' | 'failed'> {
  if (found.kind === 'absent') return { reason: 'missing' }
  return found.kind === 'outside' ? { reason: 'outside' } : { reason: found.reason }
}

/** Wo `entry` liegt: das aufgelöste Ziel, wenn es ihn gibt, sonst sein Pfad (`absent`); oder warum keines. */
type Place = { target: string; exists: boolean } | Refused<'missing' | 'outside' | 'failed'>

/** Wie `place`, aber `''` ist die Umgebung selbst: für Aufrufe, die nur nachsehen (`list`, `kind`, `stat`). */
const placeOrRoot = (environment: string, entry: string): Promise<Place> =>
  entry === '' ? Promise.resolve({ target: environment, exists: true }) : place(environment, entry)

async function place(environment: string, entry: string): Promise<Place> {
  const found = await resolve(environment, entry)
  switch (found.kind) {
    case 'entry':
      return { target: found.target, exists: true }
    case 'absent':
      return { target: found.path, exists: false }
    case 'link':
      return { reason: found.to }
    case 'outside':
      return { reason: 'outside' }
    case 'unreachable':
      return { reason: found.reason }
  }
}

/** Der Grund zu einem Lesen ohne Bytes. */
function readRefusal(
  kind: Exclude<ReadResult['kind'], 'bytes'>
): Refused<'missing' | 'not-a-file' | 'too-large' | 'failed'> {
  switch (kind) {
    case 'missing':
      return { reason: 'missing' }
    case 'folder':
    case 'notFile':
      return { reason: 'not-a-file' }
    case 'tooLarge':
      return { reason: 'too-large' }
    case 'unreadable':
      return { reason: 'failed' }
  }
}

/** Liest den Text an einem aufgelösten Ziel. */
async function readAt(target: string, maxBytes: number): Promise<ReadTextResult> {
  const read = await readBytesAt(target, maxBytes)
  if (read.kind !== 'bytes') return readRefusal(read.kind)
  const text = decodeText(read.data)
  return text === undefined ? { reason: 'not-text' } : { text, version: sha256OfBytes(read.data) }
}

export async function readBytes(
  environment: string,
  entry: string,
  limit: number,
  options: { mode?: 'whole' | 'start' } = {}
): Promise<FileBytes | BytesRefusal> {
  const found = await place(environment, entry)
  if ('reason' in found) return found
  if (!found.exists) return { reason: 'missing' }
  const read = await readBytesAt(found.target, limit, { mode: options.mode })
  if (read.kind !== 'bytes') return readRefusal(read.kind)
  // Vom Anfang gelesen ist es die ganze Datei nur, wenn vor der Grenze Schluss war.
  const whole = options.mode !== 'start' || read.data.length < limit
  return { data: read.data, size: read.size, version: whole ? sha256OfBytes(read.data) : undefined }
}

export async function readText(environment: string, entry: string, options: TextOptions = {}): Promise<ReadTextResult> {
  const found = await place(environment, entry)
  if ('reason' in found) return found
  return found.exists ? readAt(found.target, options.maxBytes ?? TEXT_BYTES) : { reason: 'missing' }
}

export async function readLines(
  environment: string,
  entry: string,
  range: { from: number; count: number },
  options: TextOptions = {}
): Promise<ReadLinesResult> {
  const found = await place(environment, entry)
  if ('reason' in found) return found
  return found.exists ? readLinesAt(found.target, range, options.maxBytes ?? LINES_BYTES) : { reason: 'missing' }
}

/** Das Ergebnis eines Schreibens an `target`: die `version` von `text` oder der Grund. */
async function written(
  target: string,
  run: () => Promise<'saved' | 'changed' | 'exists'>,
  text: string
): Promise<WriteTextResult> {
  const result = await caught(run)
  // Unter Windows scheitert das Ersetzen eines Ordners mit `EPERM`, nicht mit `EISDIR`.
  if (typeof result === 'object' && result.reason === 'locked' && (await isFolder(target)))
    return { reason: 'not-a-file' }
  if (typeof result === 'object') return result as WriteTextResult
  return result === 'saved' ? { version: sha256OfText(text) } : { reason: result }
}

const isFolder = (path: string): Promise<boolean> =>
  lstat(path).then(
    (found) => found.isDirectory(),
    () => false
  )

const asTarget = (expect: WriteExpectation): 'absent' | 'any' | { sha256: string } =>
  typeof expect === 'string' ? expect : { sha256: expect.version }

export async function writeText(
  environment: string,
  entry: string,
  text: string,
  expect: WriteExpectation
): Promise<WriteTextResult> {
  const found = await place(environment, entry)
  if ('reason' in found) return found
  return locked(found.target, () =>
    written(found.target, () => writeUnlocked(found.target, text, asTarget(expect)), text)
  )
}

export async function createExclusive(
  environment: string,
  entry: string,
  data: string | Uint8Array,
  canPublish?: () => Promise<boolean>,
  mode?: 'atomic'
): Promise<{ version: string } | Refused> {
  const found = await place(environment, entry)
  if ('reason' in found) return found
  if (found.exists) return { reason: 'exists' }
  const result = await caught(() => createExclusiveAt(found.target, data, canPublish, mode))
  if (typeof result === 'object') return result
  if (result !== 'created') return { reason: result }
  return { version: typeof data === 'string' ? sha256OfText(data) : sha256OfBytes(data) }
}

export async function makeFolder(
  environment: string,
  entry: string,
  options: { parents?: boolean } = {}
): Promise<'created' | 'exists' | Refused> {
  if (options.parents) {
    // Der vorhandene Teil des Pfads muss in der Umgebung liegen; der Rest entsteht.
    const relative = await checkReference(environment, entry)
    if (relative === undefined) return { reason: 'outside' }
    const result = await caught(() => makeFolderAt(join(environment, ...relative.split('/')), true))
    if (typeof result === 'object') return result
    // Zwischen Prüfen und Anlegen kann ein Verweis entstanden sein.
    return (await kind(environment, relative)) === 'folder' ? result : { reason: 'outside' }
  }
  const found = await place(environment, entry)
  if ('reason' in found) return found
  if (found.exists) return 'exists'
  return caught(() => makeFolderAt(found.target, false))
}

export async function remove(
  environment: string,
  entry: string,
  options: { recursive?: boolean; expect?: { version: string } } = {}
): Promise<'removed' | Refused> {
  const found = await resolve(environment, entry)
  if (found.kind !== 'entry' && found.kind !== 'link') return notThere(found)
  // Der Eintrag selbst, bei einem Verweis der Verweis.
  const expected = options.expect && { sha256: options.expect.version }
  const result = await caught(() => removeAt(found.path, options.recursive ?? false, expected))
  return typeof result === 'string' && result !== 'removed' ? { reason: result } : result
}

export async function removeEmptyFolder(environment: string, entry: string): Promise<'removed' | Refused> {
  const found = await resolve(environment, entry)
  // Ein Verweis ist kein Ordner der Umgebung: Ihn löscht nur `remove`.
  if (found.kind === 'link') return { reason: 'not-a-file' }
  if (found.kind !== 'entry') return notThere(found)
  const result = await caught(() => removeEmptyFolderAt(found.path))
  return typeof result === 'string' && result !== 'removed' ? { reason: result } : result
}

const PROBE_STALE_MS = 60 * 60 * 1000
const PROBE_NAME = /^\.(.+)\.minimap-[0-9a-f]{12}\.probe$/

/**
 * Benennt eine Probe zurück, ohne zu überschreiben, was inzwischen unter dem
 * Namen entstanden ist: `rename` überschriebe unter POSIX eine Datei ohne
 * Rückfrage. Eine Datei bekommt den Namen mit `link` (scheitert mit `EEXIST`
 * an allem, was dort liegt) und verliert dann den Probenamen; ohne harte
 * Verweise (FAT, exFAT, manche Netzlaufwerke) bleibt sie als Probe liegen,
 * lieber als zu überschreiben. Ein Verweis entsteht neu mit `symlink`, das
 * ebenso an allem scheitert; unter Windows (Art des Verweises, Rechte) bleibt
 * er liegen. Ein Ordner geht nur mit `rename`: Unter POSIX ersetzt das nur
 * einen leeren Ordner (sonst `ENOTEMPTY`, auf eine Datei `ENOTDIR`), unter
 * Windows gar nichts. Die Lücke ist also ein leerer Ordner, der zwischen der
 * Prüfung und dem Umbenennen entsteht: Er geht verloren, Inhalt nicht.
 */
async function restoreProbe(probe: string, original: string, found: Stats): Promise<void> {
  if (found.isDirectory()) {
    await rename(probe, original)
    return
  }
  if (found.isSymbolicLink()) {
    if (platform.id === 'win32') return
    await symlink(await readlink(probe), original)
  } else {
    await link(probe, original)
  }
  await unlink(probe)
}

/**
 * Eine `.probe`-Datei ist der Eintrag selbst unter dem Namen der Probe, nicht
 * ein Rest: Bricht die App zwischen Umbenennen und Zurückbenennen ab, liegt er
 * dort, und löschen darf ihn niemand. Aufräumen heißt zurückbenennen, wenn der
 * Name wieder frei ist, ohne zu überschreiben (`restoreProbe`). Frisch
 * Umbenanntes (Änderungszeit unter einer Stunde) gehört einer laufenden Probe
 * und bleibt.
 */
async function restoreProbes(folder: string): Promise<void> {
  const names = await readdir(folder).catch(() => [] as string[])
  for (const name of names) {
    const original = PROBE_NAME.exec(name)?.[1]
    if (original === undefined) continue
    const probe = join(folder, name)
    const found = await lstat(probe).catch(() => undefined)
    if (!found || Date.now() - found.ctimeMs <= PROBE_STALE_MS) continue
    const taken = await lstat(join(folder, original)).then(
      () => true,
      () => false
    )
    if (!taken) await restoreProbe(probe, join(folder, original), found).catch(() => undefined)
  }
}

/** Benennt `path` kurz um und zurück, siehe `probeMove` im Port. */
function probeAt(path: string): Promise<'movable' | (Refused & { leftAs?: string })> {
  return marked(path, async () => {
    await restoreProbes(dirname(path))
    const probe = join(dirname(path), `.${basename(path)}.minimap-${randomBytes(6).toString('hex')}.probe`)
    try {
      await rename(path, probe)
    } catch (error) {
      return reasonOf(error)
    }
    try {
      await rename(probe, path)
      return 'movable'
    } catch (error) {
      return { ...reasonOf(error), leftAs: basename(probe) }
    }
  })
}

export async function probeMove(
  environment: string,
  entry: string
): Promise<'movable' | (Refused & { leftAs?: string })> {
  const found = await resolve(environment, entry)
  return found.kind === 'entry' || found.kind === 'link' ? probeAt(found.path) : notThere(found)
}

export async function list(
  environment: string,
  folder: string,
  options: { links?: boolean; stamps?: boolean } = {}
): Promise<FolderEntry[] | Refused> {
  const found = await placeOrRoot(environment, folder)
  if ('reason' in found) return found
  if (!found.exists) return { reason: 'missing' }
  return caught(() =>
    readDir(found.target, { environment: options.links ? environment : undefined, stamps: options.stamps })
  )
}

export async function kind(
  environment: string,
  entry: string,
  options: { follow?: boolean } = {}
): Promise<EntryKind | Refused> {
  if (entry === '') return caught(async () => kindOf(await statOf(environment)))
  const found = await resolve(environment, entry)
  switch (found.kind) {
    case 'entry':
      return caught(async () => kindOf(await (options.follow === false ? lstat(found.path) : statOf(found.target))))
    case 'link':
      return options.follow === false ? 'link' : { reason: found.to }
    case 'absent':
    case 'outside':
    case 'unreachable':
      return notThere(found)
  }
}

export async function stat(environment: string, entry: string): Promise<EntryStat | Refused> {
  const found = await placeOrRoot(environment, entry)
  if ('reason' in found) return found
  if (!found.exists) return { reason: 'missing' }
  return caught(async (): Promise<EntryStat> => {
    const info = await statOf(found.target, { bigint: true })
    const { dev, ino, mode, size, mtimeNs, ctimeNs } = info
    // `rename` beim Schreiben fragt nur nach den Rechten des Ordners; die Datei selbst zählt hier.
    const writable = await access(found.target, constants.W_OK).then(
      () => true,
      () => false
    )
    return {
      // `stat` folgt dem Verweis: Ein Verweis ist es hier nie.
      kind: kindOf(info) as EntryStat['kind'],
      identity: `${dev}:${ino}`,
      modifiedAt: Number(mtimeNs / 1_000_000n),
      stamp: [dev, ino, mode, size, mtimeNs, ctimeNs].join(':'),
      executable: (mode & 0o111n) !== 0n,
      writable
    }
  })
}
