/**
 * Zwei Auswahlblätter des Compose-Baums für strukturierte Angaben (agent-driven-interactions/45): `many`, eine
 * Mehrfachauswahl, und `single`, eine Einzelwahl, beide aus 1 bis 50 angebotenen Einträgen. Anders als das Blatt
 * `choice` (2 bis 20 Optionen, Empfehlung) tragen sie die Grenzen des Kurzformats (specs/mcp/quick.mjs), etwa die
 * Quellen von sources und die Plattformen von bug. Die Kurztypen sources und bug bauen ihren Baustein daraus; ein
 * Compose-Baum darf sie ebenso tragen.
 *
 * Eine Mehrfachauswahl darf im Entwurf leer sein (`fieldDraftFits`), damit der Nutzer die letzte Wahl abwählen
 * kann; als Antwort braucht ein Pflichtblatt mindestens einen Eintrag (`fieldFits`).
 *
 * Eigene Datei ohne Import aus `compose-tree.ts`, damit kein Importkreis entsteht.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'

/** So viele Einträge hat eine Mehrfach- oder Einzelwahl höchstens. */
export const FIELD_LIMITS = { options: 50 } as const

/** Wie `nodeId` im Baum: kein Name, den jedes Objekt erbt, denn die ID ist Schlüssel der Werte. */
const fieldId = v.pipe(
  localIdSchema,
  v.check((id) => !(id in Object.prototype))
)
const label = filledText(200)
const optional = v.exactOptional(v.boolean())
const options = v.pipe(
  v.array(v.strictObject({ id: localIdSchema, label, description: v.exactOptional(filledText(2_000)) })),
  v.minLength(1),
  v.maxLength(FIELD_LIMITS.options)
)

export const manyLeafSchema = v.strictObject({ kind: v.literal('many'), id: fieldId, label, options, optional })
export const singleLeafSchema = v.strictObject({ kind: v.literal('single'), id: fieldId, label, options, optional })

type FieldLeaf = v.InferOutput<typeof manyLeafSchema> | v.InferOutput<typeof singleLeafSchema>

const offered = (leaf: FieldLeaf, id: unknown): boolean => leaf.options.some((option) => option.id === id)

/** Ob ein Wert als Entwurf passt: angebotene IDs je einmal (auch keine) bzw. eine angebotene Option. */
export function fieldDraftFits(leaf: FieldLeaf, value: unknown): boolean {
  if (leaf.kind === 'single') return offered(leaf, value)
  return Array.isArray(value) && new Set(value).size === value.length && value.every((id) => offered(leaf, id))
}

/** Ob ein Wert als Antwort passt: wie im Entwurf, eine Pflicht-Mehrfachauswahl mit mindestens einem Eintrag. */
export function fieldFits(leaf: FieldLeaf, value: unknown): boolean {
  if (!fieldDraftFits(leaf, value)) return false
  return leaf.kind === 'single' || leaf.optional === true || (Array.isArray(value) && value.length > 0)
}
