import * as v from 'valibot'
import { relativePath } from './paths'

const positive = v.pipe(v.number(), v.safeInteger(), v.minValue(1))
const label = v.pipe(
  v.string(),
  v.maxLength(4096),
  v.check((value) => !!value.trim())
)
const lines = v.pipe(
  v.object({
    kind: v.literal('lines'),
    path: v.pipe(
      label,
      v.check((path) => relativePath(path) === path)
    ),
    side: v.picklist(['old', 'new']),
    start: positive,
    end: positive,
    text: v.pipe(v.string(), v.maxLength(1_000_000))
  }),
  v.check((value) => value.end - value.start + 1 === value.text.split('\n').length)
)

const anchor = v.union([
  v.object({ kind: v.literal('ticket') }),
  lines,
  v.object({ kind: v.picklist(['criterion', 'test', 'element', 'region', 'runbook']), key: label })
])
const text = v.pipe(
  v.string(),
  v.maxLength(50_000),
  v.check((value) => !!value.trim())
)
const fields = { kind: v.picklist(['draft', 'note', 'objection']), revision: label, anchor, text }
const target = { id: v.pipe(v.string(), v.uuid()), version: positive }
const note = v.pipe(
  v.object({ ...fields, ...target, status: v.picklist(['open', 'handedOff', 'inProgress', 'ready', 'done']) }),
  v.check((item) => item.kind !== 'draft' || item.status === 'open')
)
export type ReviewNote = v.InferOutput<typeof note>

export const journalEntry = v.pipe(
  v.object({ key: label, note, at: positive }),
  v.check((entry) => entry.note.kind !== 'draft' && entry.key === entry.note.id + ':' + entry.note.version)
)
const unique = (keys: string[]) => new Set(keys).size === keys.length
const selection = v.pipe(
  v.array(v.object(target)),
  v.nonEmpty(),
  v.maxLength(1000),
  v.check((items) => unique(items.map((item) => item.id)))
)
export const reviewNotes = v.pipe(
  v.object({ notes: v.array(note), journal: v.array(journalEntry), lastConfirmation: v.optional(selection) }),
  v.check((state) => unique(state.notes.map((item) => item.id)) && unique(state.journal.map((item) => item.key)))
)
export type ReviewNotes = v.InferOutput<typeof reviewNotes>
export const reviewNotesReply = v.union([
  reviewNotes,
  v.object({ reason: v.picklist(['changed', 'invalid', 'unavailable']) })
])

export const reviewNoteChange = v.variant('kind', [
  // `id` vergibt der Aufrufer einmal je Notiz: Ein wiederholtes Anlegen nach verlorener Antwort legt nichts doppelt an.
  v.object({ kind: v.literal('create'), id: v.optional(target.id), note: v.object(fields) }),
  v.object({ kind: v.literal('edit'), ...target, text }),
  v.object({ kind: v.literal('publish'), ...target, as: v.picklist(['note', 'objection']) }),
  v.object({ kind: v.picklist(['remove', 'withdraw']), ...target }),
  v.object({
    kind: v.picklist(['handoff', 'begin', 'correct', 'confirm', 'undoConfirm']),
    targets: selection
  })
])
export type ReviewNoteChange = v.InferOutput<typeof reviewNoteChange>

/** current enthält den heutigen Ausschnitt derselben Seite. Ein fehlender Ausschnitt
 * lässt den alten Bezug sichtbar, ändert aber nie den Bearbeitungsstand. */
export function staleReviewAnchor(original: ReviewNote['anchor'], current: ReviewNote['anchor'] | null): boolean {
  if (original.kind !== 'lines') return false
  return (
    current?.kind !== 'lines' ||
    original.path !== current.path ||
    original.side !== current.side ||
    original.start !== current.start ||
    original.end !== current.end ||
    original.text !== current.text
  )
}

/** Der Chat merkt sich die bereits übernommenen Fassungen je Umgebung und Ticket. */
export function pendingReviewEntries(journal: ReviewNotes['journal'], seen: ReadonlySet<string>) {
  return journal.filter((entry) => !seen.has(entry.key))
}
