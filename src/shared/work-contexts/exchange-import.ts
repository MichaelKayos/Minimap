/**
 * Vorschau und Ausgang des Imports einer Austauschfassung (M15, Ticket 68; D15, D27, D44, ADR 0030). Die
 * Vorschau nennt je Teil Basis, lokale Fassung und Datei; Inhalte zurückgehaltener Abschnitte erscheinen nie,
 * nur ihre Zahl. Die Bestätigung gibt die Bindung der Vorschau und die Entscheidungen zurück, nie Text der Datei.
 */
import * as v from 'valibot'
import { COMPARE_CHANGES, MANUAL_CAUSES } from './exchange-compare'
import { idSchema, revisionSchema } from './model'

const digest = v.pipe(v.string(), v.regex(/^[0-9a-f]{16}$/))
const version = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))

/** Ein Teil mit Unterschied, mit dem Namen seines lokalen Abschnitts. */
export const compareItemSchema = v.object({
  key: v.string(),
  part: v.picklist(['title', 'entry']),
  section: v.string(),
  name: v.string(),
  change: v.picklist(COMPARE_CHANGES),
  base: v.optional(v.nullable(v.string())),
  local: v.nullable(v.string()),
  file: v.nullable(v.string())
})
export type CompareRow = v.InferOutput<typeof compareItemSchema>

/** Was die Vorschau bindet: Revision, Prüfsumme des Vergleichs, Dateiversion und das aufgelöste Ziel. */
export const importExpectSchema = v.object({ revision: revisionSchema, digest, file: version, target: digest })
export type ImportExpect = v.InferOutput<typeof importExpectSchema>

/**
 * `absent` keine Datei, `same` nichts zu übernehmen, `changes` Unterschiede, `manual` erst von Hand prüfen
 * (Grund in `manual`), `protected` Verweis oder unlesbare Datei.
 */
const IMPORT_STATES = ['absent', 'same', 'changes', 'manual', 'protected'] as const
export const importPreviewSchema = v.object({
  path: v.string(),
  checkoutId: idSchema,
  state: v.picklist(IMPORT_STATES),
  manual: v.optional(v.picklist(MANUAL_CAUSES)),
  /** `true`: Es gibt keine bestätigte gemeinsame Fassung; jeder Unterschied verlangt eine Entscheidung. */
  unknownBase: v.boolean(),
  items: v.array(compareItemSchema),
  /** Teile zurückgehaltener Abschnitte in der Datei; ohne Namen und Inhalt, sie bleiben unberührt. */
  ignored: v.number(),
  expect: importExpectSchema
})
export type ImportPreview = v.InferOutput<typeof importPreviewSchema>

/** Warum ein bestätigter Import abbrach; nichts wurde übernommen. */
const IMPORT_STOPS = ['target', 'file', 'content', 'undecided', 'manual'] as const
export type ImportStop = (typeof IMPORT_STOPS)[number]

export const importOutcomeSchema = v.variant('kind', [
  v.object({ kind: v.literal('imported'), revision: revisionSchema, conflicts: v.number() }),
  v.object({ kind: v.literal('stopped'), cause: v.picklist(IMPORT_STOPS) })
])
export type ImportOutcome = v.InferOutput<typeof importOutcomeSchema>
