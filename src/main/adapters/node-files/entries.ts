/**
 * Die Einträge einer Umgebung lesen und schreiben (technik/109): Jeder Aufruf
 * nimmt Umgebung und relativen Eintrag, löst ihn auf (`resolve.ts`), prüft,
 * dass er in der Umgebung liegt, und benutzt genau dieses Ziel. Fehler werden
 * hier zu Gründen (`FileReason`); Codes und Meldungen des Systems bleiben hier.
 */
import { lstat, stat } from 'node:fs/promises'
import { join } from 'node:path'
import type {
  EntryKind,
  FolderEntry,
  ReadTextResult,
  Refused,
  TextOptions,
  UpdateResult,
  WriteExpectation,
  WriteTextResult
} from '../../ports/environment-files'
import { decodeText, kindOf, readBytes, readDir } from './read'
import { checkReference, resolve } from './resolve'
import { codeOf, createExclusiveAt, locked, makeFolderAt, removeAt, sha256OfBytes, sha256OfText, writeUnlocked } from './write'

/** So groß darf ein Text ohne `maxBytes` sein. */
const TEXT_BYTES = 1_000_000

/** So oft beginnt `update` von vorn, wenn sich die Datei zwischen Lesen und Ersetzen ändert. */
const UPDATE_TRIES = 3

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
    // Unter Windows hält ein anderes Programm die Datei.
    case 'EPERM':
    case 'EBUSY':
      return { reason: 'locked' }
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

/** Wo `entry` liegt: das aufgelöste Ziel, wenn es ihn gibt, sonst sein Pfad (`absent`); oder warum keines. */
type Place = { target: string; exists: boolean } | Refused<'missing' | 'outside' | 'failed'>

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

/** Liest den Text an einem aufgelösten Ziel. */
async function readAt(target: string, maxBytes: number): Promise<ReadTextResult> {
  const read = await readBytes(target, maxBytes)
  switch (read.kind) {
    case 'bytes': {
      const text = decodeText(read.data)
      return text === undefined ? { reason: 'not-text' } : { text, version: sha256OfBytes(read.data) }
    }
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

export async function readData(
  environment: string,
  entry: string,
  maxBytes: number
): Promise<{ data: Uint8Array } | Refused<'missing' | 'not-a-file' | 'outside' | 'too-large' | 'failed'>> {
  const found = await place(environment, entry)
  if ('reason' in found) return found
  if (!found.exists) return { reason: 'missing' }
  const read = await readBytes(found.target, maxBytes)
  switch (read.kind) {
    case 'bytes':
      return { data: read.data }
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

export async function readText(environment: string, entry: string, options: TextOptions = {}): Promise<ReadTextResult> {
  const found = await place(environment, entry)
  if ('reason' in found) return found
  return found.exists ? readAt(found.target, options.maxBytes ?? TEXT_BYTES) : { reason: 'missing' }
}

/** Das Ergebnis eines Schreibens an `target`: die `version` von `text` oder der Grund. */
async function written(run: () => Promise<'saved' | 'changed' | 'exists'>, text: string): Promise<WriteTextResult> {
  const result = await caught(run)
  if (typeof result === 'object') return result as WriteTextResult
  return result === 'saved' ? { version: sha256OfText(text) } : { reason: result }
}

const asTarget = (expect: WriteExpectation): 'absent' | 'any' | { sha256: string } =>
  typeof expect === 'string' ? expect : { sha256: expect.version }

export async function writeText(environment: string, entry: string, text: string, expect: WriteExpectation): Promise<WriteTextResult> {
  const found = await place(environment, entry)
  if ('reason' in found) return found
  return locked(found.target, () => written(() => writeUnlocked(found.target, text, asTarget(expect)), text))
}

export async function update(
  environment: string,
  entry: string,
  change: (text: string) => string | undefined,
  options: TextOptions = {}
): Promise<UpdateResult> {
  const found = await place(environment, entry)
  if ('reason' in found) return found
  if (!found.exists) return { reason: 'missing' }
  const { target } = found
  return locked(target, async (): Promise<UpdateResult> => {
    for (let attempt = 0; attempt < UPDATE_TRIES; attempt++) {
      const current = await readAt(target, options.maxBytes ?? TEXT_BYTES)
      if ('reason' in current) return current
      const next = change(current.text)
      if (next === undefined || next === current.text) return { ...current, written: false }
      const result = await written(() => writeUnlocked(target, next, { sha256: current.version }), next)
      if ('version' in result) return { text: next, version: result.version, written: true }
      if (result.reason !== 'changed') return result
    }
    return { reason: 'changed' }
  })
}

export async function createExclusive(environment: string, entry: string, data: string | Uint8Array): Promise<{ version: string } | Refused> {
  const found = await place(environment, entry)
  if ('reason' in found) return found
  if (found.exists) return { reason: 'exists' }
  const result = await caught(() => createExclusiveAt(found.target, data))
  if (typeof result === 'object') return result
  if (result === 'exists') return { reason: 'exists' }
  return { version: typeof data === 'string' ? sha256OfText(data) : sha256OfBytes(data) }
}

export async function makeFolder(environment: string, entry: string, options: { parents?: boolean } = {}): Promise<'created' | 'exists' | Refused> {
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

export async function remove(environment: string, entry: string): Promise<'removed' | Refused> {
  const found = await resolve(environment, entry)
  switch (found.kind) {
    case 'entry':
    case 'link': {
      // Der Eintrag selbst, bei einem Verweis der Verweis.
      const result = await caught(() => removeAt(found.path))
      return result === 'missing' ? { reason: 'missing' } : result
    }
    case 'absent':
      return { reason: 'missing' }
    case 'outside':
      return { reason: 'outside' }
    case 'unreachable':
      return { reason: found.reason }
  }
}

export async function list(environment: string, folder: string): Promise<FolderEntry[] | Refused> {
  const found = await place(environment, folder)
  if ('reason' in found) return found
  if (!found.exists) return { reason: 'missing' }
  return caught(() => readDir(found.target))
}

export async function kind(environment: string, entry: string, options: { follow?: boolean } = {}): Promise<EntryKind | Refused> {
  const found = await resolve(environment, entry)
  switch (found.kind) {
    case 'entry':
      return caught(async () => kindOf(await (options.follow === false ? lstat(found.path) : stat(found.target))))
    case 'link':
      return options.follow === false ? 'link' : { reason: found.to }
    case 'absent':
      return { reason: 'missing' }
    case 'outside':
      return { reason: 'outside' }
    case 'unreachable':
      return { reason: found.reason }
  }
}
