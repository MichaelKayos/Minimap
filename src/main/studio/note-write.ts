/**
 * Rückmeldungen anlegen, ändern, wiederherstellen und löschen, nur im
 * Hauptprozess und nur in der `.minimap/studio/` des Fensterordners
 * (design-studio/15, S2, S8). Verglichen wird der Inhalt (`version`, SHA-256
 * des gelesenen Textes), nie die Revision: Ein fremder Stand wird nie
 * überschrieben, auch wenn die Revision gleich blieb. Bei `changed` liest es
 * den Stand nach, damit die Oberfläche „Inzwischen geändert · r{n}“ mit dem
 * aktuellen Text zeigen kann; fehlt die Datei, `gone` („Inzwischen gelöscht“).
 */
import type { AbsolutePath, EntryPath } from '../../shared/brands'
import type { Refused } from '../../shared/file-problem'
import type { StudioWriteReason } from '../../shared/studio/model'
import type { Note } from '../../shared/studio/note'
import type { EnvironmentFiles } from '../ports/environment-files'
import { noteText, patchNoteText, readNoteText, type NotePatch, type NotePatchReason } from './note-file'
import { NOTES_FOLDER, noteEntry } from './notes'

/** Der Stand, der statt des erwarteten in der Datei steht. */
interface CurrentNote {
  version: string
  revision: number
  comment: string
}

type NoteWrite =
  | { ok: true; version: string; revision: number }
  | { reason: 'changed'; current: CurrentNote }
  | Refused<StudioWriteReason>

/** Was jetzt in der Datei steht: `gone`, wenn sie fehlt; der Stand, wenn er sich lesen lässt. */
async function currentOf(files: EnvironmentFiles, environment: AbsolutePath, entry: EntryPath): Promise<NoteWrite> {
  const read = await files.readText(environment, entry)
  if ('reason' in read) return read.reason === 'missing' ? { reason: 'gone' } : { reason: 'changed' }
  const parsed = readNoteText(read.text)
  if ('reason' in parsed) return parsed
  if (parsed.kind === 'newer') return { reason: 'newer-version' }
  const { revision, comment } = parsed.note
  return { reason: 'changed', current: { version: read.version, revision, comment } }
}

/** Legt eine Rückmeldung an; nie über eine vorhandene Datei. Ein zweiter Aufruf mit derselben ID: `exists`. */
export async function createNote(files: EnvironmentFiles, environment: AbsolutePath, note: Note): Promise<NoteWrite> {
  const entry = noteEntry(note.id)
  const text = noteText({ ...note, revision: 1 })
  if (!entry || text === undefined) return { reason: 'invalid-fields' }
  const folder = await files.makeFolder(environment, NOTES_FOLDER, { parents: true })
  if (typeof folder === 'object') return folder
  const created = await files.createExclusive(environment, entry, text)
  return 'reason' in created ? created : { ok: true, version: created.version, revision: 1 }
}

/** Ändert Kommentar oder Review, nur wenn die Datei noch den Stand `version` hat. */
export async function changeNote(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  id: string,
  version: string,
  patch: NotePatch
): Promise<NoteWrite> {
  const entry = noteEntry(id)
  if (!entry) return { reason: 'gone' }
  const why: { reason?: NotePatchReason; revision?: number } = {}
  const result = await files.update(
    environment,
    entry,
    // Geändert wird der Text beim Schreiben, nicht der der Oberfläche: So greift `newer-version` immer.
    (text) => {
      const patched = patchNoteText(text, patch)
      if ('reason' in patched) {
        why.reason = patched.reason
        return undefined
      }
      why.revision = patched.revision
      return patched.text
    },
    { expect: { version } }
  )
  if ('reason' in result) return result.reason === 'changed' ? currentOf(files, environment, entry) : result
  if (why.reason) return { reason: why.reason }
  return { ok: true, version: result.version, revision: why.revision ?? 1 }
}

/**
 * „Wiederherstellen“: legt eine inzwischen gelöschte Rückmeldung mit derselben
 * ID wieder an (`expect: 'absent'`), mit der nächsten Revision. Ist die Datei
 * inzwischen wieder da, `changed` mit ihrem Stand.
 */
export async function restoreNote(files: EnvironmentFiles, environment: AbsolutePath, note: Note): Promise<NoteWrite> {
  const entry = noteEntry(note.id)
  const text = noteText(note)
  if (!entry || text === undefined) return { reason: 'invalid-fields' }
  const folder = await files.makeFolder(environment, NOTES_FOLDER, { parents: true })
  if (typeof folder === 'object') return folder
  const result = await files.update(environment, entry, () => text, { expect: 'absent' })
  if ('reason' in result) return result.reason === 'exists' ? currentOf(files, environment, entry) : result
  return { ok: true, version: result.version, revision: note.revision }
}

/**
 * Löscht eine Rückmeldung nur gegen den gelesenen Stand: Hat sie einen
 * anderen, `changed`, und sie bleibt. Eine neuere Fassung oder eine kaputte
 * Datei löscht das Studio nicht (der Explorer kann es).
 */
export async function removeNote(
  files: EnvironmentFiles,
  environment: AbsolutePath,
  { id, version }: { id: string; version: string }
): Promise<NoteWrite> {
  const entry = noteEntry(id)
  const read = entry ? await files.readText(environment, entry) : { reason: 'missing' as const }
  if ('reason' in read) return read.reason === 'missing' ? { reason: 'gone' } : read
  if (!entry) return { reason: 'gone' }
  if (read.version !== version) return currentOf(files, environment, entry)
  const parsed = readNoteText(read.text)
  if ('reason' in parsed) return parsed
  if (parsed.kind === 'newer') return { reason: 'newer-version' }
  const removed = await files.remove(environment, entry, { expect: { version } })
  if (removed !== 'removed') return removed.reason === 'changed' ? currentOf(files, environment, entry) : removed
  return { ok: true, version, revision: parsed.note.revision }
}
