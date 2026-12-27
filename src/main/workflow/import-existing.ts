/**
 * Was ein Import im Basisordner schon vorfindet (Spec anforderungen-importieren,
 * Entscheidungen 1 und 7), vollständig: Anders als das Board
 * (`readWorkflow`, mit Grenzen, unlesbare fallen weg) liest der Import jeden
 * Feature-Ordner und jedes Ticket, aber nur den Anfang der Datei (die
 * Frontmatter mit `imported_from` und `source_id`). Sonst legte ein zweiter
 * Import doppelt an, was hinter einer Grenze des Boards liegt. Wird eine
 * eigene Grenze erreicht oder lässt sich ein Ordner nicht lesen, lehnt der
 * Import ab, statt still weiterzumachen. Ein Ticket, dessen Anfang sich nicht
 * lesen lässt, zählt mit seiner Nummer aus dem Dateinamen (keine Nummer wird
 * doppelt vergeben), aber ohne Herkunft.
 */
import { childEntry, type EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import { decodeText } from '../../shared/text-shape'
import { importExisting, type ExistingBoard } from '../../shared/workflow/import/existing'
import type { ImportExisting } from '../../shared/workflow/import/plan-model'
import { ISSUE_FILE } from '../../shared/workflow/markdown'
import { relativePath } from '../../shared/workflow/paths'
import type { FolderEntry } from '../ports/environment-files'
import type { BoardWrite } from './board'

/** Höchstens so viele Feature-Ordner und Tickets liest der Import; mehr lehnt er ab (`too-many-existing`). */
export const EXISTING_LIMITS = { features: 5_000, tickets: 20_000 }

/** So viel vom Anfang einer Datei: Die Frontmatter eines Imports ist ein paar Zeilen lang. */
const HEAD_BYTES = 16_384

/** So viele Dateien liest der Import auf einmal. */
const PARALLEL = 16

/** `too-many-existing`: mehr als `EXISTING_LIMITS`; `existing-unreadable`: ein Ordner ließ sich nicht lesen. */
type ImportExistingReason = 'too-many-existing' | 'existing-unreadable'

type Files = Pick<BoardWrite, 'files' | 'environmentPath'>

/** Die Einträge eines Ordners; fehlt er, keine. */
async function listed(write: Files, folder: EntryPath): Promise<FolderEntry[] | 'unreadable'> {
  const entries = await write.files.list(write.environmentPath, folder)
  if (Array.isArray(entries)) return entries
  return entries.reason === 'missing' ? [] : 'unreadable'
}

/** Der Anfang einer Datei als Text, leer, wenn sie sich nicht lesen lässt. */
async function headOf(write: Files, entry: EntryPath | undefined): Promise<string> {
  if (entry === undefined) return ''
  const read = await write.files.readBytes(write.environmentPath, entry, HEAD_BYTES, { mode: 'start' })
  return 'data' in read ? (decodeText(read.data, true) ?? '') : ''
}

/** Liest `items` mit höchstens `PARALLEL` zugleich. */
async function inBatches<T, R>(items: readonly T[], read: (item: T) => Promise<R>): Promise<R[]> {
  const results: R[] = []
  for (let start = 0; start < items.length; start += PARALLEL) {
    results.push(...(await Promise.all(items.slice(start, start + PARALLEL).map(read))))
  }
  return results
}

type Ticket = ExistingBoard['tickets'][number]

/** Die Tickets eines Feature-Ordners, nur der Anfang je Datei. */
async function ticketsOf(write: Files, root: EntryPath, feature: string): Promise<Ticket[] | 'unreadable'> {
  const folder = childEntry(root, feature)
  const issues = folder && childEntry(folder, 'issues')
  if (issues === undefined) return []
  const entries = await listed(write, issues)
  if (entries === 'unreadable') return entries
  const found = entries.flatMap(({ name, kind }) => {
    const number = kind === 'file' ? ISSUE_FILE.exec(name)?.[1] : undefined
    return number === undefined ? [] : [{ name, number }]
  })
  return inBatches(found, async ({ name, number }) => ({
    feature,
    number,
    path: `${feature}/issues/${name}`,
    markdown: await headOf(write, childEntry(issues, name))
  }))
}

/** Die Namen unter `root` und die Feature-Ordner darunter. */
export async function listFolders(
  write: Files,
  root: EntryPath
): Promise<{ names: string[]; folders: string[] } | 'unreadable'> {
  const entries = await listed(write, root)
  if (entries === 'unreadable') return entries
  const folders = entries.filter(({ kind, name }) => kind === 'folder' && !name.startsWith('.')).map(({ name }) => name)
  return { names: entries.map(({ name }) => name), folders }
}

/** Je Feature-Ordner der Anfang von `spec.md`, leer ohne sie. */
export const readSpecs = (write: Files, root: EntryPath, folders: readonly string[]): Promise<ExistingBoard['specs']> =>
  inBatches(folders, async (folder) => {
    const at = childEntry(root, folder)
    return { folder, text: await headOf(write, at && childEntry(at, 'spec.md')) }
  })

/** Alle Feature-Ordner mit `spec.md` und Tickets, oder warum nicht. */
async function readBoard(
  write: Files,
  root: EntryPath
): Promise<Omit<ExistingBoard, 'epics'> | Refused<ImportExistingReason>> {
  const found = await listFolders(write, root)
  if (found === 'unreadable') return { reason: 'existing-unreadable' }
  const { names, folders } = found
  if (folders.length > EXISTING_LIMITS.features) return { reason: 'too-many-existing' }
  const tickets: Ticket[] = []
  for (const folder of folders) {
    const read = await ticketsOf(write, root, folder)
    if (read === 'unreadable') return { reason: 'existing-unreadable' }
    tickets.push(...read)
    if (tickets.length > EXISTING_LIMITS.tickets) return { reason: 'too-many-existing' }
  }
  return { names, specs: await readSpecs(write, root, folders), tickets }
}

/** Was im Basisordner schon steht, für den Plan; ohne Basisordner: nichts. */
export async function readImportExisting(write: BoardWrite): Promise<ImportExisting | Refused<ImportExistingReason>> {
  const root = relativePath(write.config.root)
  const board = root === undefined ? { names: [], specs: [], tickets: [] } : await readBoard(write, root)
  if ('reason' in board) return board
  return importExisting({ ...board, epics: write.config.epics })
}
