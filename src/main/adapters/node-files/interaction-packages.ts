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
 *
 * Ticket 12: Inline-HTML wird als einzige Datei des Einstiegs zum Stand, auf
 * demselben Weg wie ein Paket. Die Veröffentlichung friert das Paket als Entwurf
 * unter `.drafts/<id>/` ein (mit den ausgelassenen Dateien und ihrem Grund),
 * prüft genau diese Bytes und benennt den Entwurf nach dem Wechsel der Fassung
 * in `<Frage>/v<Fassung>/` um. Ein `snapshot` derselben Fassung wartet auf ein
 * laufendes Binden. `sweep` räumt beim Start Reste früherer Läufe weg:
 * Entwürfe, halbe Stände (`.part`) und die Dateikopien je Gast (`.copies/`).
 */
import { createHash, randomUUID } from 'node:crypto'
import { constants } from 'node:fs'
import { lstat, mkdir, readdir, readFile, realpath, rename, rm, writeFile } from 'node:fs/promises'
import { dirname, join, sep } from 'node:path'
import type { EntryPath } from '../../../shared/brands'
import type { Refused } from '../../../shared/file-problem'
import { PACKAGE_FILE_BYTES, packageEntryOf } from '../../../shared/interactions/guest-package'
import type {
  FrozenSnapshots,
  InteractionPackages,
  PackageDrafts,
  PackageReason,
  PackageSnapshot,
  PackageSource,
  SkipCause
} from '../../ports/interaction-packages'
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

/** Höchstens so viele ausgelassene Dateien nennt ein Entwurf. */
const MAX_SKIPPED = 50

/** Was das Sammeln mitzählt: Bytes und die ausgelassenen Dateien mit Grund. */
interface Budget {
  bytes: number
  skipped: { path: string; cause: SkipCause }[]
}

const skip = (budget: Budget, path: string[], cause: SkipCause): undefined => {
  if (budget.skipped.length < MAX_SKIPPED) budget.skipped.push({ path: path.join('/').slice(0, 1_024), cause })
  return undefined
}

/** Die Dateien des Pakets mit ihrem Pfad; Ordner mit Namen, die das Schema nicht ausliefert, und Verweise bleiben draußen. */
async function collect(
  root: string,
  prefix: string[],
  found: Map<EntryPath, Uint8Array>,
  budget: Budget
): Promise<'too-large' | undefined> {
  const folder = join(root, ...prefix)
  for (const dirent of await readdir(folder, { withFileTypes: true })) {
    const path = [...prefix, dirent.name]
    const step =
      dirent.isDirectory() && path.length < MAX_DEPTH
        ? await collect(root, path, found, budget)
        : await collectFile(root, path, dirent.isFile() || dirent.isDirectory() ? undefined : 'link', found, budget)
    if (step === 'too-large') return step
  }
  return undefined
}

/** Eine Datei des Pakets in den Stand; überschreitet sie die Grenzen, 'too-large'. */
async function collectFile(
  root: string,
  path: string[],
  linked: 'link' | undefined,
  found: Map<EntryPath, Uint8Array>,
  budget: Budget
): Promise<'too-large' | undefined> {
  if (linked) return skip(budget, path, linked)
  const entry = packageEntryOf(path.join('/'))
  if (!entry) return skip(budget, path, 'name')
  const read = await readChecked(root, entry, PACKAGE_FILE_BYTES)
  if ('reason' in read) return skip(budget, path, read.reason === 'too-large' ? 'too-large' : 'link')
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

/** Die Dateien eines Stands aus seiner Quelle: Inline-HTML als einzige Datei `entry`, sonst das Paket. */
async function filesOf(
  request: { workdir: string; entry: EntryPath } & PackageSource
): Promise<{ files: Map<EntryPath, Uint8Array>; skipped: Budget['skipped'] } | Refused<PackageReason>> {
  if ('inline' in request) {
    const page = new TextEncoder().encode(request.inline)
    if (page.length > PACKAGE_FILE_BYTES) return refused('too-large')
    return { files: new Map([[request.entry, page]]), skipped: [] }
  }
  const root = await packageRootOf(request.workdir, request.packagePath)
  if (typeof root !== 'string') return root
  try {
    const files = new Map<EntryPath, Uint8Array>()
    const budget: Budget = { bytes: 0, skipped: [] }
    if ((await collect(root, [], files, budget)) === 'too-large') return refused('too-large')
    return { files, skipped: budget.skipped }
  } catch {
    return refused('failed')
  }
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

/** Ein Entwurf heißt wie `randomUUID`; alles andere ist keiner. */
const DRAFT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/

/** Was beim Aufräumen unter `folder` liegt und von der App stammt: Entwürfe und Dateikopien je Gast. */
const SCRATCH = ['.drafts', '.copies']

/** Entfernt `path`, wenn es vor `before` entstand (Änderungszeit); einem Verweis wird nicht gefolgt. */
async function removeOlder(path: string, before: number): Promise<void> {
  const info = await lstat(path).catch(() => undefined)
  if (info && info.mtimeMs < before) await rm(path, { recursive: true, force: true }).catch(() => undefined)
}

/** Die Einträge eines Ordners; fehlt er, keine. */
const entriesOf = (path: string) => readdir(path, { withFileTypes: true }).catch(() => [])

/** Die Entwürfe unter `folder/.drafts/<id>/` mit demselben Aufbau wie ein Stand (`files/`, `digest`). */
function packageDrafts(folder: string, binding: Map<string, Promise<unknown>>): PackageDrafts {
  const draftPath = (id: string) => join(folder, '.drafts', id)
  async function discard(id: string): Promise<void> {
    if (DRAFT_ID.test(id)) await rm(draftPath(id), { recursive: true, force: true }).catch(() => undefined)
  }
  async function bindNow(id: string, target: string): Promise<PackageSnapshot | Refused<'failed'>> {
    const known = await existing(target)
    if (known || !DRAFT_ID.test(id)) {
      await discard(id)
      return known ?? refused('failed')
    }
    try {
      await mkdir(dirname(target), { recursive: true, mode: 0o700 })
      await rename(draftPath(id), target).catch(async (error: unknown) => {
        if (!(await existing(target))) throw error
      })
    } catch {
      return refused('failed')
    } finally {
      await discard(id)
    }
    return (await existing(target)) ?? refused('failed')
  }
  return {
    async stage(request) {
      const read = await filesOf(request)
      if ('reason' in read) return read
      const id = randomUUID()
      const digest = digestOf(read.files)
      try {
        await mkdir(join(folder, '.drafts'), { recursive: true, mode: 0o700 })
        await store(draftPath(id), read.files, digest)
      } catch {
        await discard(id)
        return refused('failed')
      }
      const root = await realpath(join(draftPath(id), 'files')).catch(() => undefined)
      return root ? { id, root, digest, files: read.files, skipped: read.skipped } : refused('failed')
    },
    bind(id, { interactionId, version }) {
      const target = join(folder, interactionId, `v${version}`)
      const run = (binding.get(target) ?? Promise.resolve()).then(() => bindNow(id, target))
      binding.set(target, run)
      void run.finally(() => {
        if (binding.get(target) === run) binding.delete(target)
      })
      return run
    },
    discard,
    async sweep(before) {
      for (const scratch of SCRATCH)
        for (const dirent of await entriesOf(join(folder, scratch)))
          await removeOlder(join(folder, scratch, dirent.name), before)
      // Halbe Stände (`.<uuid>.part`) neben den Fassungen einer Frage.
      for (const question of await entriesOf(folder)) {
        if (!question.isDirectory() || question.name.startsWith('.')) continue
        for (const dirent of await entriesOf(join(folder, question.name)))
          if (dirent.name.endsWith('.part')) await removeOlder(join(folder, question.name, dirent.name), before)
      }
    }
  }
}

/** Die Stände unter `folder` (in den App-Daten), mit den Entwürfen der Veröffentlichung (Ticket 12). */
export function interactionPackages(folder: string): InteractionPackages & PackageDrafts {
  /** Laufendes Binden je Ziel: Ein `snapshot` derselben Fassung wartet darauf, statt neu zu kopieren. */
  const binding = new Map<string, Promise<unknown>>()
  return {
    async snapshot(request) {
      const target = join(folder, request.interactionId, `v${request.version}`)
      await binding.get(target)
      const known = await existing(target)
      if (known) return known
      const read = await filesOf(request)
      if ('reason' in read) return read
      // Ohne Einstieg kein Stand: Er bliebe für diese Fassung für immer leer.
      if (!read.files.has(request.entry)) return refused('missing')
      try {
        await mkdir(dirname(target), { recursive: true, mode: 0o700 })
        await store(target, read.files, digestOf(read.files))
        return (await existing(target)) ?? refused('failed')
      } catch {
        return refused('failed')
      }
    },
    read: readChecked,
    ...packageDrafts(folder, binding)
  }
}

/** Die eingefrorenen Stände unter `folder` nur lesen (Ticket 20): kein Stand, keine Dateien. */
export function frozenSnapshots(folder: string): FrozenSnapshots {
  return {
    async files(interactionId, version) {
      if (!/^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$/.test(interactionId) || interactionId.startsWith('.'))
        return refused('missing')
      const known = await existing(join(folder, interactionId, `v${version}`))
      if (!known) return refused('missing')
      try {
        const files = new Map<EntryPath, Uint8Array>()
        const budget: Budget = { bytes: 0, skipped: [] }
        if ((await collect(known.root, [], files, budget)) === 'too-large') return refused('too-large')
        return files.size ? files : refused('missing')
      } catch {
        return refused('failed')
      }
    }
  }
}
