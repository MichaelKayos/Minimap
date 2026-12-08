/**
 * Adapter zum Port „Dateien der Umgebung“ (`ports/environment-files.ts`) mit
 * `node:fs`. Die einzige Stelle, an der eine Datei der Umgebung über eine
 * Temp-Datei und Umbenennen ersetzt wird. Auflösen steht in `resolve.ts`,
 * Lesen in `read.ts`; `environmentFiles` fasst alles zusammen.
 */
import { createHash, randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, mkdir, rename, rm, writeFile, type FileHandle } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { Sha256OfText } from '../../../shared/text-shape'
import type { EnvironmentFiles, WriteExpectation } from '../../ports/environment-files'
import { openNoFollow } from './no-follow'
import { readBytes, readDir, readText, stat } from './read'
import { checkReference, resolve, resolveEntry, resolveNew } from './resolve'

let active = 0
let generation = 0

/**
 * Merkt, wann die App selbst eine Datei schreibt (`writing()` des Ports). Das
 * Speichern des Editors an Ort und Stelle (`explorer/save.ts`) läuft nicht über
 * den Port und meldet sich hier selbst.
 */
export const writes = {
  begin(): void {
    active++
    generation++
  },
  end(): void {
    active--
    generation++
  }
}

async function marked<T>(run: () => Promise<T>): Promise<T> {
  writes.begin()
  try {
    return await run()
  } finally {
    writes.end()
  }
}

/**
 * SHA-256 eines Textes in UTF-8: das Kennzeichen eines gelesenen Stands, mit
 * dem `writeText` (`{ sha256 }`) vergleicht (`Sha256OfText` in `text-shape`).
 */
export const sha256OfText: Sha256OfText = (text) => createHash('sha256').update(text, 'utf8').digest('hex')

const codeOf = (error: unknown): string | undefined => (error as NodeJS.ErrnoException | undefined)?.code

/** Unter Windows scheitert das Ersetzen, solange ein anderes Programm die Datei hält. */
const BUSY = new Set(['EPERM', 'EBUSY', 'EACCES'])
const RENAME_TRIES = 10
const RENAME_PAUSE_MS = 20

const wait = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

/** Die eine Wiederholregel: bei `BUSY` bis zu `RENAME_TRIES` Versuche im Abstand von `RENAME_PAUSE_MS`. */
async function replaceWith(temp: string, target: string): Promise<void> {
  for (let attempt = 1; ; attempt++) {
    try {
      await rename(temp, target)
      return
    } catch (error) {
      if (attempt >= RENAME_TRIES || !BUSY.has(codeOf(error) ?? '')) throw error
      await wait(RENAME_PAUSE_MS)
    }
  }
}

/**
 * SHA-256 der Bytes der Datei; `undefined`, wenn es sie nicht als normale
 * Datei gibt oder sie nicht lesbar ist. Für Text in UTF-8 gleich dem
 * `sha256OfText` ihres Inhalts (die Leser behalten eine BOM im Text).
 */
async function sha256Of(target: string): Promise<string | undefined> {
  let file: FileHandle | undefined
  try {
    // Wie die Leser: Einem Verweis folgt der Vergleich nicht, aus einer Pipe liest er nicht.
    file = await openNoFollow(target, constants.O_RDONLY | (constants.O_NONBLOCK ?? 0))
    if (!(await file.stat()).isFile()) return undefined
    return createHash('sha256').update(await file.readFile()).digest('hex')
  } catch {
    return undefined
  } finally {
    await file?.close().catch(() => undefined)
  }
}

/** Gibt es dort etwas (auch einen Verweis ohne Ziel)? */
async function present(target: string): Promise<boolean> {
  try {
    await lstat(target)
    return true
  } catch (error) {
    const code = codeOf(error)
    if (code === 'ENOENT' || code === 'ENOTDIR') return false
    throw error
  }
}

/** `undefined`, wenn `expect` erfüllt ist; sonst die Antwort. */
async function refusal(target: string, expect: WriteExpectation): Promise<'changed' | 'exists' | undefined> {
  if (expect === 'any') return undefined
  if (expect === 'absent') return (await present(target)) ? 'exists' : undefined
  return (await sha256Of(target)) === expect.sha256 ? undefined : 'changed'
}

async function writeText(target: string, text: string, expect: WriteExpectation): Promise<'saved' | 'changed' | 'exists'> {
  const temp = join(dirname(target), `.${basename(target)}.minimap-${randomBytes(6).toString('hex')}.tmp`)
  return marked(async () => {
    try {
      await writeFile(temp, text, { encoding: 'utf8', flag: 'wx' })
      // Vergleichen und Ersetzen liegen nur durch dieses Lesen getrennt.
      const refused = await refusal(target, expect)
      if (refused) {
        await rm(temp, { force: true })
        return refused
      }
      await replaceWith(temp, target)
      return 'saved'
    } catch (error) {
      await rm(temp, { force: true }).catch(() => undefined)
      throw error
    }
  })
}

function createExclusive(target: string, data: string | Uint8Array): Promise<'created' | 'exists'> {
  return marked(async () => {
    try {
      await writeFile(target, data, typeof data === 'string' ? { encoding: 'utf8', flag: 'wx' } : { flag: 'wx' })
      return 'created'
    } catch (error) {
      if (codeOf(error) === 'EEXIST') return 'exists'
      throw error
    }
  })
}

function makeFolder(target: string, options: { parents?: boolean } = {}): Promise<'created' | 'exists'> {
  return marked(async () => {
    if (options.parents) return (await mkdir(target, { recursive: true })) === undefined ? 'exists' : 'created'
    try {
      await mkdir(target)
      return 'created'
    } catch (error) {
      if (codeOf(error) === 'EEXIST') return 'exists'
      throw error
    }
  })
}

function remove(target: string): Promise<'removed' | 'missing'> {
  return marked(async () => {
    try {
      await rm(target)
      return 'removed'
    } catch (error) {
      if (codeOf(error) === 'ENOENT') return 'missing'
      throw error
    }
  })
}

export const environmentFiles: EnvironmentFiles = {
  resolve,
  resolveEntry,
  resolveNew,
  checkReference,
  readBytes,
  readText,
  readDir,
  stat,
  writeText,
  createExclusive,
  makeFolder,
  remove,
  writing: () => ({ busy: active > 0, stamp: generation })
}
