/**
 * Die Felder einer Rückmeldung als Valibot-Schemas in Camel-Case, wie sie über
 * den Vertrag gehen und im Entwurf in den App-Daten stehen (design-studio/15).
 * Die Datei selbst liest `src/main/studio/note-file.ts` (Snake-Case).
 */
import * as v from 'valibot'
import { MAX_PAGE_KEYS, MAX_TARGETS, pageRectSchema } from '../browser-marking'
import { isStudioId } from './ids'
import { MAX_COMMENT, NOTE_REVIEWS } from './note'

const id = (prefix: 'an' | 'pr') =>
  v.pipe(
    v.string(),
    v.check((value) => isStudioId(prefix, value))
  )
const text = (max: number) => v.pipe(v.string(), v.maxLength(max))
const length = v.pipe(v.number(), v.minValue(0), v.maxValue(1_000_000))
const noteRevision = v.pipe(v.number(), v.integer(), v.minValue(1))

/** Was Datei und Vertrag gleich prüfen; die Datei nennt nur einige Schlüssel anders. */
export const noteParts = {
  id,
  text,
  length,
  target: {
    role: text(64),
    name: text(200),
    tag: v.optional(text(64)),
    classes: v.optional(v.pipe(v.array(text(256)), v.maxLength(64))),
    ancestors: v.optional(
      v.pipe(v.array(v.object({ role: text(64), name: text(200), key: v.optional(text(256)) })), v.maxLength(3))
    ),
    path: v.optional(text(500))
  }
}

const noteTargetSchema = v.object({
  ...noteParts.target,
  testId: v.optional(text(256)),
  htmlId: v.optional(text(256)),
  box: v.optional(pageRectSchema),
  confirmed: v.optional(v.literal(true))
})

export const noteFields = {
  id: id('an'),
  prototype: id('pr'),
  createdAt: v.pipe(v.string(), v.isoTimestamp()),
  revision: noteRevision,
  route: text(2048),
  viewport: v.object({ width: length, height: length }),
  review: v.picklist(NOTE_REVIEWS),
  targets: v.optional(v.pipe(v.array(noteTargetSchema), v.maxLength(MAX_TARGETS))),
  area: v.optional(
    v.object({
      x: pageRectSchema.entries.x,
      y: pageRectSchema.entries.y,
      width: length,
      height: length,
      scrollY: v.optional(length)
    })
  ),
  pageKeys: v.optional(v.pipe(v.array(text(256)), v.maxLength(MAX_PAGE_KEYS))),
  comment: text(MAX_COMMENT)
}

/**
 * Was ein offener Kommentar-Entwurf außer Text und Tab mitbringt (Q18): die
 * ID, die einmal mit dem Entwurf entsteht, beim Ändern die bearbeitete
 * Rückmeldung mit dem gelesenen Stand, dazu Ziel, Route und Viewport. Die
 * Aufnahme-ID bleibt lokal (S5, N14): Sie steht nur hier, nie in der Datei.
 */
export const noteDraftSchema = v.object({
  id: noteFields.id,
  editing: v.optional(v.boolean()),
  baseVersion: v.optional(text(200)),
  baseRevision: v.optional(noteRevision),
  createdAt: v.optional(noteFields.createdAt),
  review: v.optional(noteFields.review),
  prototype: noteFields.prototype,
  route: noteFields.route,
  viewport: noteFields.viewport,
  targets: noteFields.targets,
  area: noteFields.area,
  pageKeys: noteFields.pageKeys,
  captureId: v.optional(v.pipe(v.string(), v.regex(/^cp-[0-9a-hjkmnp-tv-z]{18}$/)))
})

export type NoteDraftFields = v.InferOutput<typeof noteDraftSchema>
