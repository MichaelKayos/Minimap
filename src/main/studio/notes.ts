/**
 * Liest die Rückmeldungen unter `.minimap/studio/notes/` im Ordner des Fensters
 * (design-studio/15, S8): nur Namen nach dem ID-Muster, eine Datei, die
 * ausfällt, verhindert die übrigen nicht. Vorübergehende Gründe (`missing`,
 * `failed`, `read-only`, ein halber Text mitten im Speichern eines anderen
 * Programms) sind kein Befund: bis zu drei weitere Versuche über etwa 1 s,
 * erst dann „gelöscht“ oder „Datei fehlerhaft“ (Spike 07 §3.1 Punkt 7). Eine
 * Datei mit unverändertem Stempel liest es nicht neu.
 */
import { childEntry, type AbsolutePath, type EntryPath } from '../../shared/brands'
import { isStudioId } from '../../shared/studio/ids'
import { NOTE_FILE, type NoteEntry, type NoteProblem } from '../../shared/studio/note'
import type { EnvironmentFiles } from '../ports/environment-files'
import { readNoteText } from './note-file'
import { STUDIO_FOLDER } from '../../shared/studio/folder'

export const NOTES_FOLDER = childEntry(STUDIO_FOLDER, 'notes')

/** Die Datei einer Rückmeldung; `undefined` für eine ID, die die App nicht schreibt. */
export function noteEntry(id: string): EntryPath | undefined {
  return isStudioId('an', id) ? childEntry(NOTES_FOLDER, `${id}.md`) : undefined
}

/** So viele Rückmeldungen liest das Studio höchstens. */
const MAX_NOTES = 1000
/** Weitere Versuche bei einem vorübergehenden Grund, und der Abstand dazwischen. */
const RETRIES = 3
const RETRY_MS = 330

type Read = NoteEntry | NoteProblem | 'missing' | 'unreadable'

export interface ReadNotes {
  notes: NoteEntry[]
  problems: NoteProblem[]
}

interface NotesReaderParts {
  files: EnvironmentFiles
  /** Wartet zwischen zwei Versuchen; im Test sofort. */
  wait?: (ms: number) => Promise<void>
}

const sleep = (ms: number): Promise<void> => new Promise((done) => setTimeout(done, ms))

/** Ein Leser je Fenster: Er merkt sich je Datei Stempel und Ergebnis. */
export function createNotesReader({ files, wait = sleep }: NotesReaderParts) {
  let cache = new Map<string, { stamp: string; read: NoteEntry | NoteProblem }>()
  let shown: AbsolutePath | undefined

  async function once(environment: AbsolutePath, name: string): Promise<Read> {
    const read = await files.readText(environment, childEntry(NOTES_FOLDER, name)!)
    if ('reason' in read) {
      if (read.reason === 'not-text' || read.reason === 'too-large') return { file: name, reason: 'invalid-format' }
      return read.reason === 'missing' ? 'missing' : 'unreadable'
    }
    const parsed = readNoteText(read.text)
    if ('reason' in parsed) return { file: name, reason: parsed.reason }
    const base = { file: name, version: read.version }
    if (parsed.kind === 'newer') return { kind: 'newer', ...base, ...parsed.preview }
    // Die Datei heißt wie ihre ID: Sonst fänden Ändern und Löschen sie nicht.
    if (name !== `${parsed.note.id}.md`) return { file: name, reason: 'invalid-fields' }
    return { kind: 'editable', ...base, ...parsed.note }
  }

  /** Ein Befund erst nach den weiteren Versuchen; ein gültiger Stand sofort. */
  async function settled(environment: AbsolutePath, name: string): Promise<Read> {
    let read = await once(environment, name)
    for (let attempt = 0; attempt < RETRIES && (typeof read === 'string' || 'reason' in read); attempt++) {
      await wait(RETRY_MS)
      read = await once(environment, name)
    }
    return read
  }

  /** Unveränderter Stempel: der gemerkte Stand; gerade nicht lesbar: der zuletzt gelesene, bis es wieder geht. */
  async function current(environment: AbsolutePath, name: string, stamp: string | undefined): Promise<Read> {
    const cached = cache.get(name)
    if (cached && stamp !== undefined && cached.stamp === stamp) return cached.read
    const found = await settled(environment, name)
    return found === 'unreadable' ? (cached?.read ?? found) : found
  }

  async function read(environment: AbsolutePath): Promise<ReadNotes> {
    if (environment !== shown) cache = new Map()
    shown = environment
    const listed = await files.list(environment, NOTES_FOLDER, { stamps: true })
    if ('reason' in listed) return { notes: [], problems: [] }
    const named = listed
      .filter(({ kind, name }) => kind === 'file' && NOTE_FILE.test(name))
      .sort((a, b) => (a.name < b.name ? -1 : 1))
      .slice(0, MAX_NOTES)
    const next = new Map<string, { stamp: string; read: NoteEntry | NoteProblem }>()
    const notes: NoteEntry[] = []
    const problems: NoteProblem[] = []
    for (const { name, stamp } of named) {
      const found = await current(environment, name, stamp)
      if (typeof found === 'string') continue
      if (stamp !== undefined) next.set(name, { stamp, read: found })
      if ('reason' in found) problems.push(found)
      else notes.push(found)
    }
    cache = next
    return { notes, problems }
  }

  return { read }
}
