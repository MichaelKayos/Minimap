/**
 * Vertrauen je Ordner für den Lader der Nutzer-Erweiterungen (erweiterungen/11, Q7): der Hash über den Inhalt einer
 * Erweiterung unter `.minimap/extensions/<id>/` und das gespeicherte Vertrauen in `userData/extension-trust.json`.
 *
 * Der Inhalt ist jede Datei im Ordner der Erweiterung, auch in Unterordnern (Manifest, Bündel, Teile davon); Verweise
 * zählen nicht und werden nicht geliefert, ebenso wenig Ordner `node_modules` (erweiterungen/13): Dort liegen die
 * Abhängigkeiten zum Bauen; ausgeliefert und gestartet werden nur Dateien mit Hash, also nichts daraus. Je Datei steht ihr SHA-256; der Hash der Erweiterung ist der SHA-256 über
 * Pfade und Hashes (`contentText`). Eine Datei, deren Stempel gleich blieb, wird nicht noch einmal gelesen. Mehr als
 * `MAX_FILES` Dateien oder eine, die sich nicht lesen lässt: kein Hash, die Erweiterung lädt nicht.
 *
 * Was nicht lesbar ist, gilt als nicht vertraut; Scheitern beim Speichern ist ein Grund, kein Wurf.
 */
import { childEntry, type AbsolutePath, type EntryPath } from '../../../shared/brands'
import { contentText, trustedAfter, trustedIn, type TrustedHashes } from '../../../shared/extension-api/trust'
import type { Refused } from '../../../shared/file-problem'
import { APP_FILES, type AppData } from '../../ports/app-data'
import type { EnvironmentFiles } from '../../ports/environment-files'

/** So viele Dateien darf eine Erweiterung im Ordner haben. */
const MAX_FILES = 2000
/** Der Ordner der Abhängigkeiten zum Bauen: zählt nicht zum Inhalt (erweiterungen/13). */
const DEPENDENCIES = 'node_modules'
/** Ob der Inhalt in diesen Eintrag hinabsteigt: in Ordner, außer dem der Abhängigkeiten. */
const descends = (kind: string, name: string): boolean => kind === 'folder' && name !== DEPENDENCIES

/** So groß darf eine Datei sein (wie beim Ausliefern). */
export const FILE_BYTES = 20_000_000

/** Der Inhalt einer Erweiterung: ihr Hash und je Datei (Pfad im Ordner der Erweiterung) deren Hash. */
export interface ExtensionContent {
  readonly hash: string
  readonly digests: ReadonlyMap<string, string>
}

/** Gespeichert, oder `failed`, wenn das Schreiben scheiterte. */
export type SaveResult = { saved: true } | Refused<'failed'>

interface ExtensionTrust {
  /** Der Inhalt des Ordners `folder` in `root`; `undefined`, wenn er sich nicht ganz lesen lässt. */
  contentOf(root: AbsolutePath, folder: EntryPath): Promise<ExtensionContent | undefined>
  /** Die vertrauten Hashes der Umgebung; `undefined`, wenn ihr nicht vertraut wird oder nichts lesbar ist. */
  trusted(environment: AbsolutePath): TrustedHashes | undefined
  /** Vertraut den bestätigten Hashes, zu den bisherigen; nur für die Erweiterungen in `present`. */
  trust(environment: AbsolutePath, confirmed: TrustedHashes, present: readonly string[]): SaveResult
  /** Nimmt das Vertrauen für die Umgebung zurück. */
  revoke(environment: AbsolutePath): SaveResult
}

const hex = (buffer: ArrayBuffer): string =>
  Array.from(new Uint8Array(buffer), (byte) => byte.toString(16).padStart(2, '0')).join('')

/** SHA-256 der Bytes, als Hex. */
export const digestOf = async (bytes: Uint8Array | string): Promise<string> =>
  hex(
    await crypto.subtle.digest(
      'SHA-256',
      typeof bytes === 'string' ? new TextEncoder().encode(bytes) : new Uint8Array(bytes)
    )
  )

interface Options {
  files: Pick<EnvironmentFiles, 'list' | 'readBytes'>
  data: Pick<AppData, 'read' | 'setKey'>
}

interface Found {
  readonly path: string
  readonly entry: EntryPath
  readonly stamp: string | undefined
}

export function createExtensionTrust({ files, data }: Options): ExtensionTrust {
  /** Der Hash je Datei mit ihrem Stempel, je Umgebung und Eintrag; gilt, solange der Stempel gleich ist. */
  let known = new Map<string, { stamp: string; digest: string }>()

  /** Alle Dateien unter `folder`, ohne Verweisen zu folgen; `undefined`, wenn es zu viele sind oder etwas fehlt. */
  async function walk(root: AbsolutePath, folder: EntryPath, prefix: string, out: Found[]): Promise<boolean> {
    const listed = await files.list(root, folder, { stamps: true })
    if ('reason' in listed) return false
    for (const { name, kind, stamp } of listed) {
      const entry = childEntry(folder, name)
      if (!entry || out.length > MAX_FILES) return false
      const path = prefix ? `${prefix}/${name}` : name
      if (kind === 'file') out.push({ path, entry, stamp })
      else if (descends(kind, name) && !(await walk(root, entry, path, out))) return false
    }
    return out.length <= MAX_FILES
  }

  async function digestOfFile(root: AbsolutePath, { entry, stamp }: Found): Promise<string | undefined> {
    const key = `${root}\0${entry}`
    const cached = known.get(key)
    if (stamp !== undefined && cached?.stamp === stamp) return cached.digest
    const read = await files.readBytes(root, entry, FILE_BYTES)
    if ('reason' in read) return undefined
    const digest = await digestOf(read.data)
    if (stamp !== undefined) known.set(key, { stamp, digest })
    return digest
  }

  function save(environment: AbsolutePath, value: TrustedHashes | undefined): SaveResult {
    try {
      data.setKey(APP_FILES.extensionTrust, environment, value)
      return { saved: true }
    } catch {
      return { reason: 'failed' }
    }
  }

  function trusted(environment: AbsolutePath): TrustedHashes | undefined {
    try {
      return trustedIn(data.read(APP_FILES.extensionTrust), environment)
    } catch {
      // Nicht lesbar heißt nicht vertraut.
      return undefined
    }
  }

  return {
    async contentOf(root, folder) {
      const found: Found[] = []
      if (!(await walk(root, folder, '', found))) return undefined
      const digests = await Promise.all(found.map((one) => digestOfFile(root, one)))
      if (digests.some((one) => one === undefined)) return undefined
      if (known.size > MAX_FILES * 10) known = new Map()
      const pairs = found.map(({ path }, index) => ({ path, digest: digests[index] as string }))
      return { hash: await digestOf(contentText(pairs)), digests: new Map(pairs.map((one) => [one.path, one.digest])) }
    },
    trusted,
    trust: (environment, confirmed, present) =>
      save(environment, trustedAfter(trusted(environment), confirmed, present)),
    revoke: (environment) => save(environment, undefined)
  }
}
