/**
 * Port `InteractionPackages` mit `node:fs`: der unveränderliche Stand eines
 * Pakets unter `<App-Daten>/interaction-packages/<Frage>/v<Fassung>/`, darin
 * `files/` mit den Dateien und `digest` mit dem SHA-256 über Pfade und
 * Inhalte. Ein Stand entsteht in einem Ordner daneben und bekommt erst
 * vollständig seinen Namen; gibt es ihn schon, bleibt er, wie er ist.
 *
 * Arbeitsordner und Paket werden einmal kanonisch aufgelöst; das Paket muss im
 * kanonischen Arbeitsordner liegen. Eine Datei zählt nur, wenn ihr Weg ohne
 * Verweis auskommt (der kanonische Pfad ist der erwartete), sie eine normale
 * Datei mit genau einem harten Link ist und die geöffnete Datei dieselbe ist
 * wie die geprüfte (Gerät und Inode wie bei `lstat`).
 */
import { createHash, randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, mkdir, readdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, sep } from 'node:path'
import type { EntryPath } from '../../../shared/brands'
import type { Refused } from '../../../shared/file-problem'
import { PACKAGE_FILE_BYTES, packageEntryOf } from '../../../shared/interactions/guest-package'
import type { InteractionPackages, PackageReason, PackageSnapshot } from '../../ports/interaction-packages'
import { sha256OfBytes } from '../node-hash'
import { openNoFollow } from './no-follow'
import { codeOf } from './write'

/** Höchstens so viele Dateien und Bytes hat ein Stand. */
const MAX_FILES = 512
const MAX_BYTES = 64 * 1024 * 1024
/** Höchstens so viele Ordnerebenen samt Dateiname, wie das Schema ausliefert. */
const MAX_DEPTH = 8

const refused = <R extends string>(reason: R): Refused<R> => ({ reason })

/** Liegt `inner` in `outer` (beide kanonisch)? Der Ordner selbst zählt mit. */
const isWithin = (outer: string, inner: string): boolean =>
  inner === outer || inner.startsWith(outer.endsWith(sep) ? outer : outer + sep)

/**
 * Liest genau die geprüfte Datei: kein Verweis auf dem Weg ab `root`, eine normale
 * Datei mit einem harten Link, die geöffnete gleich der geprüften.
 */
async function readChecked(
  root: string,
  entry: EntryPath,
  limit: number
): Promise<Uint8Array | Refused<'missing' | 'too-large'>> {
  try {
    const expected = join(await realpath(root), ...entry.split('/'))
    if ((await realpath(expected)) !== expected) return refused('missing')
    const checked = await lstat(expected, { bigint: true })
    if (!checked.isFile()) return refused('missing')
    const file = await openNoFollow(expected, constants.O_RDONLY)
    try {
      const opened = await file.stat({ bigint: true })
      const same = opened.dev === checked.dev && opened.ino === checked.ino
      if (!opened.isFile() || opened.nlink !== 1n || !same) return refused('missing')
      if (opened.size > BigInt(limit)) return refused('too-large')
      const data = await file.readFile()
      return data.length > limit ? refused('too-large') : new Uint8Array(data)
    } finally {
      await file.close().catch(() => undefined)
    }
  } catch {
    return refused('missing')
  }
}

/** Die Dateien des Pakets mit ihrem Pfad; Ordner mit Namen, die das Schema nicht ausliefert, und Verweise bleiben draußen. */
async function collect(
  root: string,
  prefix: string[],
  found: Map<EntryPath, Uint8Array>,
  budget: { bytes: number }
): Promise<'too-large' | undefined> {
  const folder = join(root, ...prefix)
  for (const dirent of await readdir(folder, { withFileTypes: true })) {
    const path = [...prefix, dirent.name]
    const step =
      dirent.isDirectory() && path.length < MAX_DEPTH
        ? await collect(root, path, found, budget)
        : await collectFile(root, dirent.isFile() ? path : undefined, found, budget)
    if (step === 'too-large') return step
  }
  return undefined
}

/** Eine Datei des Pakets in den Stand; überschreitet sie die Grenzen, 'too-large'. */
async function collectFile(
  root: string,
  path: string[] | undefined,
  found: Map<EntryPath, Uint8Array>,
  budget: { bytes: number }
): Promise<'too-large' | undefined> {
  const entry = path ? packageEntryOf(path.join('/')) : undefined
  if (!entry) return undefined
  const read = await readChecked(root, entry, PACKAGE_FILE_BYTES)
  if ('reason' in read) return undefined
  budget.bytes += read.length
  found.set(entry, read)
  return found.size > MAX_FILES || budget.bytes > MAX_BYTES ? 'too-large' : undefined
}

/** SHA-256 über die nach Pfad sortierten Paare aus Pfad und SHA-256 des Inhalts. */
function digestOf(files: ReadonlyMap<EntryPath, Uint8Array>): string {
  const hash = createHash('sha256')
  for (const entry of [...files.keys()].sort()) {
    const content = sha256OfBytes(files.get(entry)!)
    hash.update(`${entry}\n${content}\n`)
  }
  return hash.digest('hex')
}

/** Das Paket kanonisch, im kanonischen Arbeitsordner; sonst der Grund. */
async function packageRootOf(workdir: string, packagePath: string): Promise<string | Refused<PackageReason>> {
  try {
    const base = await realpath(workdir)
    const root = await realpath(join(base, ...packagePath.split('/')))
    if (!isWithin(base, root)) return refused('outside')
    return (await lstat(root)).isDirectory() ? root : refused('missing')
  } catch (error) {
    return refused(codeOf(error) === 'ENOENT' ? 'missing' : 'failed')
  }
}

/** Ein vorhandener Stand: Ordner und Digest. */
async function existing(target: string): Promise<PackageSnapshot | undefined> {
  try {
    const digest = (await readFile(join(target, 'digest'), 'utf8')).trim()
    return /^[0-9a-f]{64}$/.test(digest) ? { root: await realpath(join(target, 'files')), digest } : undefined
  } catch {
    return undefined
  }
}

/** Schreibt den Stand erst daneben und benennt ihn dann; gewinnt ein anderer, gilt dessen Stand. */
async function store(target: string, files: ReadonlyMap<EntryPath, Uint8Array>, digest: string) {
  const partial = join(dirname(target), `.${randomUUID()}.part`)
  try {
    for (const [entry, data] of files) {
      const path = join(partial, 'files', ...entry.split('/'))
      await mkdir(dirname(path), { recursive: true, mode: 0o700 })
      await writeFile(path, data, { mode: 0o600 })
    }
    await mkdir(join(partial, 'files'), { recursive: true, mode: 0o700 })
    await writeFile(join(partial, 'digest'), digest, { mode: 0o600 })
    await rename(partial, target).catch(async (error: unknown) => {
      if (!(await existing(target))) throw error
    })
  } finally {
    await rm(partial, { recursive: true, force: true }).catch(() => undefined)
  }
}

/** Nur das Lesen aus einem Stand: für das Schema der Gäste (`createInteractionPolicy`). */
export const packageFiles: Pick<InteractionPackages, 'read'> = { read: readChecked }

/** Die Stände unter `folder` (in den App-Daten). */
export function interactionPackages(folder: string): InteractionPackages {
  return {
    async snapshot({ interactionId, version, workdir, packagePath, entry }) {
      const target = join(folder, interactionId, `v${version}`)
      const known = await existing(target)
      if (known) return known
      const root = await packageRootOf(workdir, packagePath)
      if (typeof root !== 'string') return root
      try {
        const files = new Map<EntryPath, Uint8Array>()
        if ((await collect(root, [], files, { bytes: 0 })) === 'too-large') return refused('too-large')
        // Ohne Einstieg kein Stand: Er bliebe für diese Fassung für immer leer.
        if (!files.has(entry)) return refused('missing')
        await mkdir(dirname(target), { recursive: true, mode: 0o700 })
        await store(target, files, digestOf(files))
        return (await existing(target)) ?? refused('failed')
      } catch {
        return refused('failed')
      }
    },
    read: readChecked
  }
}
