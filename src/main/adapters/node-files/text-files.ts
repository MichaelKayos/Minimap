/**
 * Adapter zum Port „Dateien der Umgebung“ (`ports/environment-files.ts`) mit
 * `node:fs`. Die einzige Stelle, an der eine Datei der Umgebung über eine
 * Temp-Datei und Umbenennen ersetzt wird. Auflösen steht in `resolve.ts`,
 * Lesen in `read.ts`; `environmentFiles` fasst alles zusammen.
 */
import { createHash, randomBytes } from 'node:crypto'
import { constants } from 'node:fs'
import { chmod, link, lstat, mkdir, readdir, rename, rm, writeFile, type FileHandle } from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import type { Sha256OfText } from '../../../shared/text-shape'
import type { EnvironmentFiles, WriteExpectation } from '../../ports/environment-files'
import { platform } from '../platform'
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

/** `undefined`, wenn `expect` (ohne `'absent'`) erfüllt ist; sonst die Antwort. */
async function refusal(target: string, expect: { sha256: string } | 'any'): Promise<'changed' | undefined> {
  if (expect === 'any') return undefined
  return (await sha256Of(target)) === expect.sha256 ? undefined : 'changed'
}

/**
 * Die eine Wiederholregel: bei `BUSY` bis zu `RENAME_TRIES` Versuche im Abstand
 * von `RENAME_PAUSE_MS`. Vor jedem Versuch gilt `expect` neu: Die Wiederholung
 * greift gerade dann, wenn ein anderes Programm die Datei hält und schreibt.
 */
async function replaceWith(temp: string, target: string, expect: { sha256: string } | 'any'): Promise<'saved' | 'changed'> {
  for (let attempt = 1; ; attempt++) {
    const refused = await refusal(target, expect)
    if (refused) return refused
    try {
      await rename(temp, target)
      return 'saved'
    } catch (error) {
      if (attempt >= RENAME_TRIES || !BUSY.has(codeOf(error) ?? '')) throw error
      await wait(RENAME_PAUSE_MS)
    }
  }
}

/**
 * So scheitert `link` auf einem Dateisystem ohne harte Verweise (FAT, exFAT,
 * manche Netzlaufwerke). Dann legt `writeText` wie `createExclusive` an.
 */
const NO_HARD_LINKS = new Set(['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS', 'EXDEV', 'EMLINK'])

/** `'absent'`: Anlegen und Prüfen in einem Schritt; `link` scheitert an allem, was dort liegt, mit `EEXIST`. */
async function createFrom(temp: string, target: string, text: string): Promise<'saved' | 'exists'> {
  try {
    await link(temp, target)
    return 'saved'
  } catch (error) {
    const code = codeOf(error)
    if (code === 'EEXIST') return 'exists'
    if (!NO_HARD_LINKS.has(code ?? '')) throw error
  }
  try {
    await writeFile(target, text, { encoding: 'utf8', flag: 'wx', flush: true })
    return 'saved'
  } catch (error) {
    if (codeOf(error) === 'EEXIST') return 'exists'
    throw error
  }
}

/** Die Rechte der vorhandenen Datei; `undefined`, wenn dort keine normale Datei liegt oder unter Windows. */
async function modeOf(target: string): Promise<number | undefined> {
  // Unter Windows ist der Modus nur das Schreibschutz-Merkmal; das bleibt, wie es war.
  if (platform.id === 'win32') return undefined
  try {
    const found = await lstat(target)
    return found.isFile() ? found.mode & 0o7777 : undefined
  } catch {
    return undefined
  }
}

const STALE_MS = 60 * 60 * 1000

/** Das Muster der Temp-Dateien eines Ziels: `.<name>.minimap-<12 Hex>.tmp`. */
const tempName = (name: string, id: string): string => `.${name}.minimap-${id}.tmp`
const isTempOf = (name: string, entry: string): boolean =>
  entry.startsWith(`.${name}.minimap-`) && /^[0-9a-f]{12}\.tmp$/.test(entry.slice(name.length + 10))

/** Räumt Temp-Dateien desselben Ziels weg, die ein Absturz vor über einer Stunde liegen ließ. */
async function sweep(target: string): Promise<void> {
  const folder = dirname(target)
  const name = basename(target)
  const entries = await readdir(folder).catch(() => [] as string[])
  for (const entry of entries.filter((entry) => isTempOf(name, entry))) {
    const path = join(folder, entry)
    const found = await lstat(path).catch(() => undefined)
    if (found?.isFile() && Date.now() - found.mtimeMs > STALE_MS) await rm(path, { force: true }).catch(() => undefined)
  }
}

const locks = new Map<string, Promise<unknown>>()

/**
 * Je Ziel ein Schreibvorgang nach dem anderen. So liegt zwischen Prüfen und
 * Ersetzen kein zweiter `writeText` der App auf dasselbe Ziel, auch für
 * Aufrufer ohne eigene Reihenfolge (`serially` in `workflow/write.ts` bleibt
 * für Abläufe aus mehreren Schritten).
 */
function locked<T>(target: string, run: () => Promise<T>): Promise<T> {
  const result = (locks.get(target) ?? Promise.resolve()).then(run, run)
  const tail = result.then(() => undefined, () => undefined)
  locks.set(target, tail)
  void tail.then(() => {
    if (locks.get(target) === tail) locks.delete(target)
  })
  return result
}

function writeText(target: string, text: string, expect: WriteExpectation): Promise<'saved' | 'changed' | 'exists'> {
  return locked(target, () =>
    marked(async () => {
      await sweep(target)
      const temp = join(dirname(target), tempName(basename(target), randomBytes(6).toString('hex')))
      try {
        // `flush`: Die Bytes liegen auf der Platte, bevor die Temp-Datei das Ziel ersetzt.
        await writeFile(temp, text, { encoding: 'utf8', flag: 'wx', flush: true })
        const mode = await modeOf(target)
        if (mode !== undefined) await chmod(temp, mode)
        return expect === 'absent' ? await createFrom(temp, target, text) : await replaceWith(temp, target, expect)
      } finally {
        // Nach `rename` gibt es sie nicht mehr, nach `link` ist sie der zweite Name des Ziels.
        await rm(temp, { force: true }).catch(() => undefined)
      }
    })
  )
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
