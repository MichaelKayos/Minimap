/**
 * Der Ordner `.minimap/azure-devops/backlog/` (azure-devops/03, 04). Geschrieben und entfernt wird nur über den Stand,
 * der vorher gelesen wurde, und nur an Dateien, die ein Abruf angelegt hat. Was von Hand geändert ist, sagt der Plan;
 * ob es trotzdem geschieht, entscheidet der Nutzer (`backlog.ts`).
 */
import { BACKLOG_FOLDER, sameConnection, type AzureConnection } from '../../shared/azure-devops/connection'
import type { BacklogItem, KeptFile } from '../../shared/azure-devops/backlog'
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { createSerially } from '../../shared/util/serially'
import { mapLimited } from '../../shared/util/map-limited'
import type { EnvironmentFiles } from '../ports/environment-files'
import type { WorkItem } from '../ports/azure-devops'
import { readBacklogFile, sameText, type BacklogFile } from './backlog-file'

type FileName = `${number}.md`
export const nameOf = (id: number): FileName => `${id}.md`
/** Beschreibungen können groß sein; darüber gilt eine Datei als nicht zuzuordnen. */
const FILE_BYTES = 16_000_000
/** So viele Dateien liest er zugleich; bis zu 2.000 nacheinander dauerten auf einer langsamen Platte viele Sekunden. */
const FILES_AT_ONCE = 32

export type BacklogFiles = Pick<EnvironmentFiles, 'readText' | 'update' | 'remove' | 'makeFolder' | 'list' | 'hash'>

/** Schreiben über den Stand `version` (ohne: anlegen) oder genau diesen Stand entfernen. */
type Change = { kind: 'write'; text: string; version: string | undefined } | { kind: 'remove'; version: string }

/** Was an einer Datei zu tun ist; mit `edited` nur, wenn der Nutzer zustimmt. */
export interface FileChange {
  file: FileName
  change: Change
  edited?: { title: string | undefined }
}
export type FilePlan = FileChange | { file: FileName; kept: KeptFile['why'] }

/** Ein Pull kann während des Lesens einen neueren Stand gebracht haben, als der Dienst ihn eben nannte: Der gilt. */
const isNewer = (own: { revision: number | undefined }, revision: number | undefined): boolean =>
  own.revision !== undefined && revision !== undefined && own.revision > revision

/** Eine gelesene Datei; `file` fehlt, wenn sie nicht zuzuordnen ist. */
interface Known {
  stamp: string | undefined
  file: BacklogFile | undefined
}

export function createBacklogFolder(files: BacklogFiles) {
  const sha256 = files.hash.sha256OfText
  /** Je Ordner die zuletzt gelesenen Dateien mit ihrem Stempel: Die Seite liest den Stand oft. */
  const cache = new Map<AbsolutePath, Map<FileName, Known>>()
  /** Je Ordner ein Lesen nach dem anderen: Das nächste findet die meisten Dateien im Zwischenspeicher. */
  const serially = createSerially()

  /**
   * Eine Datei zu lesen kann den Prozess kurz belegen, und viele kommen zugleich von der Platte. Jede wartet darum auf
   * eine eigene Runde der Ereignisschleife; dazwischen kommt alles andere dran.
   */
  const ownTurn = (): Promise<void> => serially('turn', () => new Promise<void>((resolve) => setImmediate(resolve)))

  const entry = (file: FileName): EntryPath => childEntry(BACKLOG_FOLDER, file)

  /** Eine eigene Datei mit ihrem Stand; `foreign`, wenn dort etwas anderes liegt. */
  async function readOwn(root: AbsolutePath, connection: AzureConnection, id: number) {
    const read = await files.readText(root, entry(nameOf(id)), { maxBytes: FILE_BYTES })
    if ('reason' in read) return read.reason === 'missing' ? 'missing' : 'foreign'
    const own = readBacklogFile(read.text, sha256)
    if (!own || own.item.id !== id || !sameConnection(connection, own.connection)) return 'foreign'
    return { ...read, revision: own.revision, edited: own.item.edited ? { edited: { title: own.item.title } } : {} }
  }

  async function planWrite(
    root: AbsolutePath,
    connection: AzureConnection,
    { id, revision }: Pick<WorkItem, 'id' | 'revision'>,
    text: string
  ): Promise<FilePlan | undefined> {
    const file = nameOf(id)
    const own = await readOwn(root, connection, id)
    if (own === 'missing') return { file, change: { kind: 'write', text, version: undefined } }
    if (own === 'foreign') return { file, kept: 'foreign' }
    if (sameText(own.text, text)) return undefined
    if (isNewer(own, revision)) return { file, kept: 'changed' }
    return { file, change: { kind: 'write', text, version: own.version }, ...own.edited }
  }

  async function planRemoval(
    root: AbsolutePath,
    connection: AzureConnection,
    { id, revision }: { id: number; revision: number | undefined }
  ): Promise<FilePlan | undefined> {
    const file = nameOf(id)
    const own = await readOwn(root, connection, id)
    if (own === 'missing') return undefined
    // Eben war sie noch zuzuordnen.
    if (own === 'foreign' || isNewer(own, revision)) return { file, kept: 'changed' }
    return { file, change: { kind: 'remove', version: own.version }, ...own.edited }
  }

  async function apply(root: AbsolutePath, { file, change }: FileChange): Promise<KeptFile['why'] | undefined> {
    if (change.kind === 'remove') {
      const removed = await files.remove(root, entry(file), { expect: { version: change.version } })
      if (removed === 'removed' || removed.reason === 'missing') return undefined
      return removed.reason === 'changed' ? 'changed' : 'not-removed'
    }
    const { text, version } = change
    const expect = version === undefined ? 'absent' : { version }
    const written = await files.update(root, entry(file), () => text, { expect, maxBytes: FILE_BYTES })
    if (!('reason' in written)) return undefined
    return ['changed', 'exists', 'missing'].includes(written.reason) ? 'changed' : 'not-written'
  }

  async function readFile(root: AbsolutePath, name: FileName): Promise<BacklogFile | undefined> {
    const read = await files.readText(root, entry(name), { maxBytes: FILE_BYTES })
    if ('reason' in read) return undefined
    await ownTurn()
    const file = readBacklogFile(read.text, sha256)
    return file && nameOf(file.item.id) === name ? file : undefined
  }

  async function scan(root: AbsolutePath): Promise<BacklogFile[]> {
    const entries = await files.list(root, BACKLOG_FOLDER, { stamps: true })
    const before = cache.get(root)
    const names = Array.isArray(entries) ? entries : []
    const own = names.flatMap(({ name, kind, stamp }) => {
      const file = nameOf(Number.parseInt(name, 10))
      return kind === 'file' && name === file ? { file, stamp } : []
    })
    const known = await mapLimited(own, FILES_AT_ONCE, async ({ file, stamp }): Promise<[FileName, Known]> => {
      const last = before?.get(file)
      if (last && stamp !== undefined && last.stamp === stamp) return [file, last]
      return [file, { stamp, file: await readFile(root, file) }]
    })
    const now = new Map(known)
    cache.set(root, now)
    return Array.from(now.values()).flatMap(({ file }) => file ?? [])
  }

  return {
    /** `undefined`: Die Datei steht schon so da. */
    planWrite,
    /** `undefined`: Die Datei gibt es nicht mehr. */
    planRemoval,
    /** `undefined`: getan. Sonst steht die Datei noch da, wie sie war. */
    apply,
    /** `false`: Es gibt den Ordner nicht, und er ließ sich nicht anlegen. */
    async make(root: AbsolutePath): Promise<boolean> {
      const made = await files.makeFolder(root, BACKLOG_FOLDER, { parents: true })
      return made === 'created' || made === 'exists'
    },
    /** Die Work Items dieser Verbindung, nach Nummer. */
    async all(root: AbsolutePath, connection: AzureConnection): Promise<BacklogItem[]> {
      const files = await serially(root, () => scan(root))
      return files
        .flatMap((file) => (sameConnection(connection, file.connection) ? file.item : []))
        .sort((one, other) => one.id - other.id)
    }
  }
}
