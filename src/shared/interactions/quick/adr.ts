/**
 * Kurztyp `adr`: eine Architekturentscheidung begründen (agent-driven-interactions/53, E11, komponenten.md „adr“).
 * Der Agent nennt den Betreff und mindestens zwei Varianten, jede mit ihrem Nachteil (`cost`). Der Nutzer wählt eine
 * Variante, begründet sie und nennt optional, wann sie erneut zu prüfen ist. Die Antwort ist genau
 * `{optionId, reason, revisit}`: die ID der gewählten Variante (nie ihre Stelle), die Begründung mit sichtbarem
 * Zeichen und unverändert, die Wiedervorlage als Text, leer, wenn der Nutzer keine nennt.
 *
 * Über `quick.mjs` hinaus (Ticket 53, „Binde den geprüften ADR-Entwurf an das aktuelle Modell“) darf der Inhalt
 * zwei optionale Angaben tragen, die nie in die Antwort gehen:
 * - `model`: das C4-Modell, auf das sich die Entscheidung stützt, als Frage `architecture` mit ihrer Fassung und dem
 *   Quellstand `revision` (Ticket 49, 51). Der Rahmen nennt diesen Modellstand; die Übernahme prüft ihn erneut.
 * - `document`: die ADR-Datei (`adr/*.md`), in die der Nutzer den Entwurf nach der Änderungsvorschau übernehmen darf
 *   (Ticket 38). Bis dahin bleibt der ADR ein Entwurf: Die Antwort schreibt nichts.
 *
 * Im App-Rahmen ist adr ein flacher Compose-Baum (`field-type.ts`): eine Einzelwahl mit dem Nachteil als
 * Beschreibung, darunter Begründung und Wiedervorlage. Die Beschriftungen sind 200 Zeichen lang wie jede Option im
 * Baum; quick.mjs erlaubt 2000.
 */
import * as v from 'valibot'
import { fitsDocument, lockedTarget } from '../document-target'
import { counterSchema, filledText, interactionIdSchema, localIdSchema } from '../ids'
import { breach } from '../reasons'
import { firstRepeat } from './choice'
import { FIELD_LIMITS } from './compose-fields'
import { projectPath } from './compose-data'
import { fieldType, notesField } from './field-type'
import type { QuickType } from './quick-type'

/** Die Felder der Antwort, zugleich die Blatt-IDs des Baums. */
export const ADR_FIELDS = { optionId: 'optionId', reason: 'reason', revisit: 'revisit' } as const

/** Das Modell, auf das sich die Entscheidung stützt: Frage `architecture`, ihre Fassung und der Quellstand. */
const adrModelSchema = v.strictObject({
  interactionId: interactionIdSchema,
  version: counterSchema,
  revision: localIdSchema
})
export type AdrModel = v.InferOutput<typeof adrModelSchema>

/** Die ADR-Datei des Entwurfs: in einem Ordner `adr/`, nie ein gesperrtes Ziel (`document-target.ts`). */
const adrDocumentSchema = v.strictObject({
  path: v.pipe(
    projectPath,
    v.check((path) => fitsDocument('adr', path) && !lockedTarget(path))
  )
})

const adrContent = v.strictObject({
  type: v.literal('adr'),
  subject: filledText(2_000),
  options: v.pipe(
    v.array(v.strictObject({ id: localIdSchema, label: filledText(200), cost: filledText(2_000) })),
    v.minLength(2),
    v.maxLength(FIELD_LIMITS.options)
  ),
  model: v.exactOptional(adrModelSchema),
  document: v.exactOptional(adrDocumentSchema)
})

export type AdrContent = v.InferOutput<typeof adrContent>

/** Was der Rahmen neben dem Baum zeigt (Ticket 53): Modellstand und Ziel der Übernahme, wenn der Inhalt sie nennt. */
export interface AdrFrame {
  model?: AdrModel
  document?: { path: string }
}

export const adrFrameSchema = v.strictObject({
  model: v.exactOptional(adrModelSchema),
  document: v.exactOptional(v.strictObject({ path: v.pipe(v.string(), v.nonEmpty(), v.maxLength(500)) }))
})

/** Der geprüfte Inhalt einer Frage `adr`; `undefined` bei jedem anderen Inhalt. */
export function adrContentOf(content: unknown): AdrContent | undefined {
  const read = v.safeParse(adrContent, content)
  return read.success ? read.output : undefined
}

const fields = (content: AdrContent) => [
  {
    kind: 'single' as const,
    id: ADR_FIELDS.optionId,
    label: ADR_FIELDS.optionId,
    options: content.options.map(({ id, label, cost }) => ({ id, label, description: cost }))
  },
  notesField(ADR_FIELDS.reason),
  notesField(ADR_FIELDS.revisit, true)
]

const base = fieldType<'adr', AdrContent>({
  type: 'adr',
  content: adrContent,
  rules: ({ options }) => {
    const twice = firstRepeat(options.map(({ id }) => id))
    return twice !== undefined ? breach(`/content/options/${twice}/id`, 'unique_ids') : undefined
  },
  subject: ({ subject }) => subject,
  fields
})

export const adrType: QuickType<'adr', AdrContent> = {
  ...base,
  frame(content) {
    const shown = base.frame?.(content)
    return (
      shown && {
        ...shown,
        adr: { ...(content.model && { model: content.model }), ...(content.document && { document: content.document }) }
      }
    )
  }
}
