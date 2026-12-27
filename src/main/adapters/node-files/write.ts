/**
 * Schreiben in die Umgebung mit `node:fs`: die einzige Stelle, an der eine
 * Datei der Umgebung über eine Temp-Datei und Umbenennen ersetzt wird. Alles
 * hier nimmt aufgelöste Pfade; Auflösen und Prüfen stehen in `entries.ts`
 * und `resolve.ts`, zusammengefasst in `text-files.ts`.
 */
import { randomBytes } from 'node:crypto'
import { constants, realpathSync } from 'node:fs'
import {
  chmod,
  link,
  lstat,
  mkdir,
  readdir,
  rename,
  rm,
  rmdir,
  unlink,
  writeFile,
  type FileHandle
} from 'node:fs/promises'
import { basename, dirname, join } from 'node:path'
import { containsPath } from '../../../shared/path-containment'
import { sha256OfBytes } from '../node-hash'
import { pathPlatform, platform } from '../platform'
import { openNoFollow } from './no-follow'

/** Unter welcher Bedingung `writeTextAt` ersetzt: wie `WriteExpectation` im Port, mit dem SHA-256 der Bytes. */
type TargetExpectation = { sha256: string } | 'absent' | 'any'

/** Je Umgebung, nach der jemand gefragt hat: wie viele Schreibvorgänge laufen, und eine Marke. */
interface Writing {
  paths: string[]
  active: number
  stamp: number
}

const environments = new Map<string, Writing>()

function writingIn(environment: string): Writing {
  let found = environments.get(environment)
  if (!found) {
    let real = environment
    try {
      real = realpathSync.native(environment)
    } catch {
      // Gibt es die Umgebung nicht, schreibt dort auch niemand.
    }
    found = { paths: real === environment ? [environment] : [environment, real], active: 0, stamp: 0 }
    environments.set(environment, found)
  }
  return found
}

/** Ob die App gerade in `environment` schreibt, und eine Marke, die sich mit jedem Beginn und Ende ändert. */
export function writing(environment: string): { busy: boolean; stamp: number } {
  const found = writingIn(environment)
  return { busy: found.active > 0, stamp: found.stamp }
}

/** Merkt, wann die App selbst nach `target` schreibt (`writing`), in jeder Umgebung, die es enthält. */
export async function marked<T>(target: string, run: () => Promise<T>): Promise<T> {
  const touched = [...environments.values()].filter(({ paths }) =>
    paths.some((path) => containsPath(path, target, pathPlatform))
  )
  for (const one of touched) {
    one.active++
    one.stamp++
  }
  try {
    return await run()
  } finally {
    for (const one of touched) {
      one.active--
      one.stamp++
    }
  }
}

export const codeOf = (error: unknown): string | undefined => (error as NodeJS.ErrnoException | undefined)?.code

/**
 * Unter Windows scheitert das Ersetzen, solange ein anderes Programm die Datei
 * hält; nur dort lohnt das Warten. Anderswo sind dieselben Codes echte
 * Absagen (Rechte, Besitzer): Sie gehen sofort weiter.
 */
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
    return sha256OfBytes(await file.readFile())
  } catch {
    return undefined
  } finally {
    await file?.close().catch(() => undefined)
  }
}

/** `undefined`, wenn `expect` (ohne `'absent'`) erfüllt ist; sonst die Antwort. */
async function refusal(target: string, expect: Exclude<TargetExpectation, 'absent'>): Promise<'changed' | undefined> {
  if (expect === 'any') return undefined
  return (await sha256Of(target)) === expect.sha256 ? undefined : 'changed'
}

/**
 * Die eine Wiederholregel: unter Windows bei `BUSY` bis zu `RENAME_TRIES` Versuche im Abstand
 * von `RENAME_PAUSE_MS`. Vor jedem Versuch gilt `expect` neu: Die Wiederholung
 * greift gerade dann, wenn ein anderes Programm die Datei hält und schreibt.
 */
async function replaceWith(
  temp: string,
  target: string,
  expect: Exclude<TargetExpectation, 'absent'>
): Promise<'saved' | 'changed'> {
  for (let attempt = 1; ; attempt++) {
    const refused = await refusal(target, expect)
    if (refused) return refused
    try {
      await rename(temp, target)
      return 'saved'
    } catch (error) {
      if (attempt >= RENAME_TRIES || platform.id !== 'win32' || !BUSY.has(codeOf(error) ?? '')) throw error
      await wait(RENAME_PAUSE_MS)
    }
  }
}

/**
 * So scheitert `link` auf einem Dateisystem ohne harte Verweise (FAT, exFAT,
 * manche Netzlaufwerke). Nur ohne Vorgabe zur Atomizität darf dann der Ersatzweg schreiben.
 */
const NO_HARD_LINKS = new Set(['EPERM', 'ENOTSUP', 'EOPNOTSUPP', 'ENOSYS', 'EXDEV', 'EMLINK'])

/** Text als UTF-8, Bytes wie sie sind. */
const encodingOf = (data: string | Uint8Array): { encoding?: 'utf8' } =>
  typeof data === 'string' ? { encoding: 'utf8' } : {}

/** `'absent'`: `link` prüft und veröffentlicht in einem Schritt. */
async function linkNewFile(temp: string, target: string, mode?: 'atomic'): Promise<'saved' | 'exists' | 'fallback'> {
  try {
    await link(temp, target)
    return 'saved'
  } catch (error) {
    const code = codeOf(error)
    if (code === 'EEXIST') return 'exists'
    if (!mode && NO_HARD_LINKS.has(code ?? '')) return 'fallback'
    throw error
  }
}

async function createFrom(
  temp: string,
  target: string,
  data: string | Uint8Array,
  canPublish?: () => Promise<boolean>,
  mode?: 'atomic'
): Promise<'saved' | 'exists' | 'changed'> {
  if (canPublish && !(await canPublish())) return 'changed'
  const result = await linkNewFile(temp, target, mode)
  if (result !== 'fallback') return result
  if (canPublish && !(await canPublish())) return 'changed'
  try {
    await writeFile(target, data, { ...encodingOf(data), flag: 'wx', flush: true })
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

/** Ein frischer Name für die Temp-Datei neben `target`. */
const newTemp = (target: string): string =>
  join(dirname(target), tempName(basename(target), randomBytes(6).toString('hex')))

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
 * Aufrufer ohne eigene Reihenfolge (`serially` in `workflow/board.ts` bleibt
 * für Abläufe aus mehreren Schritten).
 */
export function locked<T>(target: string, run: () => Promise<T>): Promise<T> {
  const result = (locks.get(target) ?? Promise.resolve()).then(run, run)
  const tail = result.then(
    () => undefined,
    () => undefined
  )
  locks.set(target, tail)
  void tail.then(() => {
    if (locks.get(target) === tail) locks.delete(target)
  })
  return result
}

/**
 * Schreibt `text` nach `target`, siehe `writeText` im Port. `changed`: Der Stand
 * passt nicht mehr (`{ sha256 }`), `exists`: Es gibt das Ziel (`'absent'`). Fehler
 * gehen weiter, die Temp-Datei nicht. Ohne Sperre: Der Aufrufer hält sie (`locked`).
 */
export function writeUnlocked(
  target: string,
  text: string,
  expect: TargetExpectation
): Promise<'saved' | 'changed' | 'exists'> {
  return marked(target, async () => {
    await sweep(target)
    const temp = newTemp(target)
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
}

/** `writeUnlocked` unter der Sperre des Ziels. Der Port nimmt dafür `writeText`; die Fälle aus `fixtures/files/text-files.json` prüfen es hier. */
export const writeTextAt = (
  target: string,
  text: string,
  expect: TargetExpectation
): Promise<'saved' | 'changed' | 'exists'> => locked(target, () => writeUnlocked(target, text, expect))

/**
 * Legt eine Datei an, nie über eine vorhandene, und zwar ganz oder gar nicht:
 * Die Bytes liegen erst in einer Temp-Datei (`fsync`), dann legt `link` sie
 * unter dem Namen des Ziels an (wie `writeTextAt` mit `'absent'`). Text als UTF-8.
 */
export function createExclusiveAt(
  target: string,
  data: string | Uint8Array,
  canPublish?: () => Promise<boolean>,
  mode?: 'atomic'
): Promise<'created' | 'exists' | 'changed'> {
  return marked(target, async () => {
    await sweep(target)
    const temp = newTemp(target)
    try {
      await writeFile(temp, data, { ...encodingOf(data), flag: 'wx', flush: true })
      const result = await createFrom(temp, target, data, canPublish, mode)
      return result === 'saved' ? 'created' : result
    } finally {
      await rm(temp, { force: true }).catch(() => undefined)
    }
  })
}

/** Legt einen Ordner an; mit `parents` auch fehlende darüber. Andere Fehler gehen weiter. */
export function makeFolderAt(target: string, parents: boolean): Promise<'created' | 'exists'> {
  return marked(target, async () => {
    if (parents) return (await mkdir(target, { recursive: true })) === undefined ? 'exists' : 'created'
    try {
      await mkdir(target)
      return 'created'
    } catch (error) {
      if (codeOf(error) === 'EEXIST') return 'exists'
      throw error
    }
  })
}

/**
 * Löscht einen leeren Ordner mit `rmdir`, das an jedem Inhalt scheitert; `exists`, wenn etwas darin liegt. Einen
 * Verweis nie: `rmdir` löschte unter Windows eine Junction.
 */
export function removeEmptyFolderAt(target: string): Promise<'removed' | 'missing' | 'exists' | 'not-a-file'> {
  return marked(target, async () => {
    try {
      if (!(await lstat(target)).isDirectory()) return 'not-a-file'
      await rmdir(target)
      return 'removed'
    } catch (error) {
      const code = codeOf(error)
      if (code === 'ENOENT') return 'missing'
      if (code === 'ENOTEMPTY' || code === 'EEXIST') return 'exists'
      throw error
    }
  })
}

/** Löscht einen Verweis, nie sein Ziel. */
async function removeLink(path: string): Promise<void> {
  try {
    await unlink(path)
  } catch (error) {
    // Eine Junction oder ein Verweis auf einen Ordner unter Windows: `rmdir` löscht
    // nur den Verweis, nie den Inhalt des Ziels. Anderswo scheitert es, dann zählt der erste Fehler.
    await rmdir(path).catch(() => {
      throw error
    })
  }
}

/**
 * Löscht eine Datei oder einen Verweis, mit `recursive` auch einen Ordner mit
 * allem darin. `rm` folgt Verweisen darin nicht, es löscht nur sie selbst.
 * Mit `expect` (`{ sha256 }`) nur, wenn die Datei noch diesen Stand hat, sonst
 * `changed`; das Prüfen und Löschen läuft unter der Sperre des Ziels.
 */
export function removeAt(
  target: string,
  recursive: boolean,
  expect?: { sha256: string }
): Promise<'removed' | 'missing' | 'changed'> {
  const run = (): Promise<'removed' | 'missing' | 'changed'> =>
    marked(target, async () => {
      try {
        if ((await lstat(target)).isSymbolicLink()) await removeLink(target)
        else {
          if (expect && (await refusal(target, expect))) return 'changed'
          await rm(target, { recursive })
        }
        return 'removed'
      } catch (error) {
        if (codeOf(error) === 'ENOENT') return 'missing'
        throw error
      }
    })
  return expect ? locked(target, run) : run()
}
