/**
 * Vertrag für die Rückmeldungen des Studios (design-studio/15, S2, S7, S8): ihr
 * Stand im Ordner des Fensters, Anlegen, Ändern, Wiederherstellen und Löschen.
 * Geschrieben wird nur im Hauptprozess, immer gegen den gelesenen Stand.
 */
import * as v from 'valibot'
import { captureInfoSchema } from '../browser-capture'
import type { Refused } from '../file-problem'
import { noteFields } from '../studio/note-schema'
import { STUDIO_WRITE_REASONS, type StudioWriteReason } from '../studio/model'
import { MAX_COMMENT, NOTE_REVIEWS, type Note, type NotesSnapshot } from '../studio/note'
import { STUDIO_SCHEMA_VERSION } from '../studio/prototype-file'
import { event, none, nothing, request, schemaOf } from './define'
import { revision } from './values'

const text = (max: number) => v.pipe(v.string(), v.maxLength(max))
const version = text(200)
const noteRevision = noteFields.revision
const id = (prefix: 'an' | 'pr') => (prefix === 'an' ? noteFields.id : noteFields.prototype)

const note = schemaOf<Note>()(v.object(noteFields))

const file = text(200)
const editable = v.object({ kind: v.literal('editable'), file, version, ...noteFields })
const newer = v.object({
  kind: v.literal('newer'),
  file,
  version,
  schemaVersion: v.pipe(v.number(), v.minValue(STUDIO_SCHEMA_VERSION + 1)),
  id: v.optional(text(200)),
  prototype: v.optional(text(200)),
  createdAt: v.optional(text(64)),
  revision: v.optional(v.number()),
  route: v.optional(text(2048)),
  comment: v.optional(text(MAX_COMMENT))
})

const snapshot = schemaOf<NotesSnapshot>()(
  v.object({
    revision,
    notes: v.array(v.variant('kind', [editable, newer])),
    problems: v.array(v.object({ file, reason: v.picklist(['conflicted', 'invalid-format', 'invalid-fields']) }))
  })
)

/**
 * Nach einem Schreibweg: der neue Stand (`version`, `revision`), oder warum
 * nicht. `changed` mit `current`: In der Datei steht inzwischen dieser Stand
 * („Inzwischen geändert · r{n}“); `gone`: Sie fehlt („Inzwischen gelöscht“).
 */
export type NoteWriteResult =
  | { ok: true; version: string; revision: number }
  | { reason: 'changed'; current: { version: string; revision: number; comment: string } }
  | Refused<StudioWriteReason>
const writeResult = schemaOf<NoteWriteResult>()(
  v.union([
    v.object({ ok: v.literal(true), version, revision: noteRevision }),
    v.object({
      reason: v.literal('changed'),
      current: v.object({ version, revision: noteRevision, comment: text(MAX_COMMENT) })
    }),
    v.object({ reason: v.picklist(STUDIO_WRITE_REASONS) })
  ])
)

export const studioNotes = {
  /** Das Fenster zeigt die Rückmeldungen; der Stand kommt über `snapshot`. */
  show: request('studio-notes.show', { in: none, out: nothing, reads: true }),
  snapshot: event('studio-notes.snapshot', snapshot, { role: 'state' }),
  /**
   * Legt eine Rückmeldung an. Die ID entsteht einmal mit dem Entwurf; ein
   * zweiter Aufruf mit ihr bekommt `exists` (S7). Zeit und Revision setzt der Hauptprozess.
   * `captureId` (Bereich) kommt nicht in die Datei; der Hauptprozess ordnet die
   * Aufnahme in den App-Daten der Rückmeldung zu (design-studio/14).
   */
  create: request('studio-notes.create', {
    in: v.object({
      id: id('an'),
      prototype: id('pr'),
      route: noteFields.route,
      viewport: noteFields.viewport,
      targets: noteFields.targets,
      area: noteFields.area,
      pageKeys: noteFields.pageKeys,
      comment: text(MAX_COMMENT),
      captureId: v.optional(captureInfoSchema.entries.captureId)
    }),
    out: writeResult
  }),
  /**
   * Ändert Kommentar oder Review, oder ordnet die Ziele neu zu (design-studio/19),
   * nur gegen den gelesenen Stand (`version`).
   */
  change: request('studio-notes.change', {
    in: v.object({
      id: id('an'),
      version,
      comment: v.optional(text(MAX_COMMENT)),
      review: v.optional(v.picklist(NOTE_REVIEWS)),
      targets: noteFields.targets,
      pageKeys: noteFields.pageKeys
    }),
    out: writeResult
  }),
  /** „Wiederherstellen“: legt eine inzwischen gelöschte Rückmeldung mit derselben ID wieder an. */
  restore: request('studio-notes.restore', { in: note, out: writeResult }),
  /** Löscht die Datei, nur gegen den gelesenen Stand; eine neuere Fassung nie. */
  remove: request('studio-notes.remove', { in: v.object({ id: id('an'), version }), out: writeResult })
}
