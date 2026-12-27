/**
 * Whiteboards als `.canvas` im Ordner der Umgebung speichern, auflisten und lesen (app-whiteboards/05, 06). Keine
 * vorhandene Datei wird ohne Rückfrage überschrieben: Eine neue entsteht nur, wo nichts liegt, eine vorhandene wird nur
 * gegen den gelesenen Stand geschrieben; mit dessen Zeichnung als Grundlage kommen fremde Änderungen dazu. Wo neue Dateien liegen, bestimmt der Hauptprozess; eine schon gespeicherte
 * nennt die Oberfläche, geöffnet und geschrieben wird nur eine `.canvas` in der Umgebung.
 */
import { childEntry, ROOT_ENTRY, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { CANVAS_EDIT_BYTES } from '../../shared/canvas/model'
import type { Board } from '../../shared/whiteboard/board'
import { readWhiteboard, whiteboardText, type ReadWhiteboard } from '../../shared/whiteboard/file'
import { mergedText } from '../../shared/whiteboard/merge'
import {
  canvasEntry,
  countedName,
  isWhiteboardName,
  nameFromTitle,
  whiteboardNameOf
} from '../../shared/whiteboard/file-name'
import {
  type ListedWhiteboard,
  type OpenedWhiteboard,
  type SavedWhiteboard,
  type UnreadableWhiteboard,
  type WhiteboardFile,
  type WhiteboardList,
  type WhiteboardPage,
  type WhiteboardReason,
  type WhiteboardSave,
  type WhiteboardTarget
} from '../../shared/whiteboard/saved'
import { PARALLEL_READS } from '../environment'
import type { EnvironmentFiles, UpdateOptions } from '../ports/environment-files'
import { boardsAtLocation, boardsElsewhere, type Candidate } from './candidates'
import { createCanvasFile } from './create-file'
import { whiteboardLocation } from './location'

/** So oft liest das Zusammenführen neu, wenn die Datei sich währenddessen wieder ändert. */
const MERGE_ATTEMPTS = 5

/** So weit zählt der Name einer Seite. */
const MAX_COUNT = 1_000

type Files = Pick<EnvironmentFiles, 'list' | 'readText' | 'update' | 'makeFolder'>
type Problem = { reason: WhiteboardReason }
type ListedFile = { listed: ListedWhiteboard } | { unreadable: UnreadableWhiteboard }
type KnownFile = { stamp: string; found: ListedFile }

const byteLength = (text: string): number => Buffer.byteLength(text, 'utf8')

/** Nimmt einen Fund in die Liste auf, mit seinem Ordner, wenn er nicht am Speicherort liegt. */
function addTo(result: WhiteboardList, found: ListedFile, folder: string | undefined): void {
  const place = folder === undefined ? {} : { folder }
  if ('listed' in found) result.files.push({ ...found.listed, ...place })
  else result.unreadable.push({ ...found.unreadable, ...place })
}

/** Ein Lesefehler kann beim nächsten Mal vorbei sein, ohne dass sich die Datei ändert. */
const mayPass = (found: ListedFile): boolean => 'unreadable' in found && found.unreadable.reason === 'failed'

export function createWhiteboardFiles({ files }: { files: Files }) {
  /** Je Umgebung, was die letzten Listen lasen, mit dem Stempel der Datei: Nur Geändertes wird neu gelesen. */
  const known = new Map<AbsolutePath, ReadonlyMap<EntryPath, KnownFile>>()

  async function read(
    environment: AbsolutePath,
    path: string
  ): Promise<{ file: WhiteboardFile; read: Exclude<ReadWhiteboard, Problem> } | Problem> {
    const entry = canvasEntry(path)
    if (!entry) return { reason: 'outside' }
    const text = await files.readText(environment, entry, { maxBytes: CANVAS_EDIT_BYTES })
    if ('reason' in text) return text
    const found = readWhiteboard(text.text)
    if ('reason' in found) return found
    return { file: { path: entry, name: whiteboardNameOf(entry), version: text.version }, read: found }
  }

  /** Eine gespeicherte Datei mit ihrer Zeichnung. */
  async function open(environment: AbsolutePath, path: string): Promise<OpenedWhiteboard | Problem> {
    const found = await read(environment, path)
    if ('reason' in found) return found
    const { page, ...drawing } = found.read
    return { file: { ...found.file, ...(page && { page }) }, ...drawing }
  }

  /** `undefined`: Die Datei ist seit dem Auflisten fort. */
  async function listedFile(environment: AbsolutePath, path: EntryPath): Promise<ListedFile | undefined> {
    const found = await open(environment, path)
    if (!('reason' in found)) return { listed: found.file }
    return found.reason === 'missing'
      ? undefined
      : { unreadable: { path, name: whiteboardNameOf(path), reason: found.reason } }
  }

  /** Liest die Dateien, soweit sie sich seit der letzten Liste geändert haben; `covers`: welche Pfade gefragt waren. */
  async function listed(
    environment: AbsolutePath,
    candidates: readonly Candidate[],
    covers: (path: EntryPath) => boolean
  ): Promise<WhiteboardList> {
    const wanted = candidates.toSorted((a, b) => a.path.localeCompare(b.path))
    const before = known.get(environment) ?? new Map<EntryPath, KnownFile>()
    // Was diese Liste nicht umfasst, bleibt bekannt: Speicherort und Projekt wechseln sich ab.
    const now = new Map([...before].filter(([path]) => !covers(path)))
    const result: WhiteboardList = { files: [], unreadable: [] }
    for (let next = 0; next < wanted.length; next += PARALLEL_READS) {
      const batch = await Promise.all(
        wanted.slice(next, next + PARALLEL_READS).map(async (candidate) => {
          const cached = before.get(candidate.path)
          const fresh = !cached || cached.stamp !== candidate.stamp
          return { ...candidate, found: fresh ? await listedFile(environment, candidate.path) : cached.found }
        })
      )
      for (const { path, stamp, folder, found } of batch) {
        if (!found) continue
        addTo(result, found, folder)
        if (stamp !== undefined && !mayPass(found)) now.set(path, { stamp, found })
      }
    }
    known.set(environment, now)
    return result
  }

  /** Alle Whiteboards am Speicherort. Was sich nicht lesen lässt, steht mit seinem Grund daneben. */
  async function list(environment: AbsolutePath): Promise<WhiteboardList | Problem> {
    const here = await boardsAtLocation(files, environment)
    if ('reason' in here) return here
    const inLocation = `${here.location}/`
    return listed(
      environment,
      here.found,
      (path) => path.startsWith(inLocation) && !path.slice(inLocation.length).includes('/')
    )
  }

  /** Alle Whiteboards des Projekts, dieselben Dateien wie in der Bibliothek; Vorlagen gehören nicht dazu. */
  async function listProject(environment: AbsolutePath): Promise<WhiteboardList | Problem> {
    const here = await boardsAtLocation(files, environment)
    if ('reason' in here) return here
    const { found, truncated } = await boardsElsewhere(files, environment, here.location)
    const list = await listed(environment, [...here.found, ...found], () => true)
    return truncated ? { ...list, truncated } : list
  }

  async function write(
    environment: AbsolutePath,
    entry: EntryPath,
    { board, page }: { board: Board; page: WhiteboardPage | undefined },
    options: UpdateOptions
  ): Promise<WhiteboardFile | Problem> {
    let refusal: WhiteboardReason | undefined
    const result = await files.update(
      environment,
      entry,
      // Ohne Datei `undefined` (mit `create`).
      (current: string | undefined) => {
        const next = whiteboardText(board, { current, page })
        if ('reason' in next) refusal = next.reason
        else if (byteLength(next.text) > CANVAS_EDIT_BYTES) refusal = 'too-large'
        else return next.text
        return undefined
      },
      { ...options, maxBytes: CANVAS_EDIT_BYTES }
    )
    if (refusal) return { reason: refusal }
    if ('reason' in result) return result
    return { path: entry, name: whiteboardNameOf(entry), version: result.version }
  }

  /** Legt eine Datei am Speicherort unter dem ersten freien der `names` an; `exists`, wenn alle vergeben sind. */
  async function create(
    environment: AbsolutePath,
    names: readonly string[],
    { board, page }: { board: Board; page: WhiteboardPage | undefined }
  ): Promise<WhiteboardFile | Problem> {
    if (!names.every(isWhiteboardName)) return { reason: 'invalid-name' }
    const next = whiteboardText(board, { page })
    if ('reason' in next) return next
    if (byteLength(next.text) > CANVAS_EDIT_BYTES) return { reason: 'too-large' }
    const folder = await whiteboardLocation(files, environment)
    if (typeof folder === 'object') return folder
    const made = await createCanvasFile(files, environment, { folder, names, text: next.text })
    if ('reason' in made) return made
    return { path: made.entry, name: whiteboardNameOf(made.entry), version: made.version }
  }

  function createForPage(
    environment: AbsolutePath,
    page: WhiteboardPage,
    board: Board
  ): Promise<WhiteboardFile | Problem> {
    const name = nameFromTitle(page.title)
    const names = Array.from({ length: MAX_COUNT }, (_, at) => countedName(name, at + 1))
    return create(environment, names, { board, page })
  }

  /**
   * Führt Grundlage, Fläche und Datei zusammen und schreibt gegen genau den Stand, der dafür gelesen wurde. `changed`:
   * Konflikt, unlesbar, gelöscht, oder die Datei ändert sich ununterbrochen.
   */
  async function merge(
    environment: AbsolutePath,
    entry: EntryPath,
    { board, ...input }: { board: Board; base: Board; page: WhiteboardPage | undefined; overwrite: boolean }
  ): Promise<SavedWhiteboard | Problem> {
    for (let attempt = 0; attempt < MERGE_ATTEMPTS; attempt++) {
      const now = await files.readText(environment, entry, { maxBytes: CANVAS_EDIT_BYTES })
      if ('reason' in now) return { reason: now.reason === 'failed' ? 'failed' : 'changed' }
      const next = mergedText(board, { ...input, current: now.text })
      if ('reason' in next) return next
      if (byteLength(next.text) > CANVAS_EDIT_BYTES) return { reason: 'too-large' }
      const options = { expect: { version: now.version }, maxBytes: CANVAS_EDIT_BYTES }
      const written = await files.update(environment, entry, () => next.text, options)
      if (!('reason' in written)) {
        const { text: _written, ...merged } = next
        return { path: entry, name: whiteboardNameOf(entry), version: written.version, merged }
      }
      if (written.reason !== 'changed') return written
    }
    return { reason: 'changed' }
  }

  async function saveTo(
    environment: AbsolutePath,
    { path, version, base, page }: Extract<WhiteboardTarget, { kind: 'file' }>,
    board: Board
  ): Promise<SavedWhiteboard | Problem> {
    const entry = canvasEntry(path)
    if (!entry) return { reason: 'outside' }
    if (base) {
      const merged = await merge(environment, entry, { board, base, page, overwrite: version === null })
      if (version !== null || !('reason' in merged) || merged.reason !== 'changed') return merged
    }
    if (version !== null) return write(environment, entry, { board, page }, { expect: { version } })
    // Nach der Rückfrage: Auch wenn die Datei samt Ordner inzwischen fehlt, geht die Zeichnung nicht verloren.
    const folder = childEntry(ROOT_ENTRY, ...entry.split('/').slice(0, -1))
    const made = folder && (await files.makeFolder(environment, folder, { parents: true }))
    if (typeof made === 'object') return made
    return write(environment, entry, { board, page }, { create: true })
  }

  /** Schreibt ein Whiteboard; scheitert es, bleibt jede Datei, wie sie war. */
  function save(environment: AbsolutePath, { board, target }: WhiteboardSave): Promise<SavedWhiteboard | Problem> {
    switch (target.kind) {
      case 'new':
        return create(environment, [target.name], { board, page: undefined })
      case 'page':
        return createForPage(environment, target.page, board)
      case 'file':
        return saveTo(environment, target, board)
    }
  }

  return { list, listProject, open, save }
}

export type WhiteboardFiles = ReturnType<typeof createWhiteboardFiles>
