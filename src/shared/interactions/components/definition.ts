/**
 * Die deklarative Definition einer eigenen Komponente (agent-driven-interactions/59; E12, komponenten.md
 * „Wiederverwenden und erweitern“): ID, unveränderliche Version, Titel und höchstens 20 Felder der Arten text, notes,
 * number, choice und many. Rein, ohne Dateisystem.
 *
 * Die Form prüft Valibot streng: Jedes fremde Feld ist `unknown_field`, also auch eingebettete Rechte
 * (`permissions`), Antworten oder Vorbelegungen (`value`, `answers`), Ausdrücke und Skripte; eine fremde Feldart
 * (`script`) ist `allowed_value`. Was das Schema der Werkzeugliste nicht ausdrückt, prüft `readDefinition` danach:
 * doppelte Feld- und Options-IDs (`unique_ids`) und IDs, die jedes Objekt schon erbt (`invalid_value`). Jede
 * Ablehnung nennt Feldpfad und Regel, nie den gesendeten Wert.
 *
 * Eine Definition wird nie über create_interaction ausgeführt und ersetzt keinen Kurztyp: Sie lebt in ihrem eigenen
 * Namensraum (`componentId`) und trägt nur Daten.
 */
import * as v from 'valibot'
import { counterSchema, filledText } from '../ids'
import { breach, inputBreach, type Refusal } from '../reasons'

/** Grenzen einer Definition (komponenten.md): Felder, Optionen je Auswahl, Länge der Anzeigenamen. */
export const COMPONENT_LIMITS = { fields: 20, options: 20, minOptions: 2, label: 120, idLength: 48 } as const

/** Kleinbuchstabe vorn, danach höchstens 47 aus Kleinbuchstaben, Ziffern, `.`, `-` und `_`. */
const COMPONENT_ID_PATTERN = /^[a-z][a-z0-9._-]{0,47}$/

/**
 * Eine ID der Definition, eines Felds oder einer Option; kein geerbtes Glied (sonst läse `values[id]` es) und nicht
 * `prototype` (wie im Baukasten).
 */
export const componentPartId = v.pipe(
  v.string(),
  v.regex(COMPONENT_ID_PATTERN),
  v.check((id) => !(id in Object.prototype) && id !== 'prototype')
)

const label = filledText(COMPONENT_LIMITS.label)
const optional = v.optional(v.boolean())

const optionSchema = v.strictObject({ id: componentPartId, label })

const plainField = v.strictObject({
  id: componentPartId,
  label,
  kind: v.picklist(['text', 'notes', 'number']),
  optional
})

const choiceField = v.strictObject({
  id: componentPartId,
  label,
  kind: v.picklist(['choice', 'many']),
  options: v.pipe(
    v.array(optionSchema),
    v.minLength(COMPONENT_LIMITS.minOptions),
    v.maxLength(COMPONENT_LIMITS.options)
  ),
  optional
})

/** Die Form einer Definition; auch das Eingabeschema von define_component in der Werkzeugliste. */
export const componentDefinitionSchema = v.strictObject({
  id: componentPartId,
  version: counterSchema,
  title: label,
  fields: v.pipe(
    v.array(v.variant('kind', [plainField, choiceField])),
    v.minLength(1),
    v.maxLength(COMPONENT_LIMITS.fields)
  )
})

export type ComponentDefinition = v.InferOutput<typeof componentDefinitionSchema>
export type ComponentField = ComponentDefinition['fields'][number]

/** Die erste doppelte ID einer Liste als Stelle; sonst `-1`. */
function repeatedAt(ids: readonly string[]): number {
  const seen = new Set<string>()
  return ids.findIndex((id) => {
    if (seen.has(id)) return true
    seen.add(id)
    return false
  })
}

/** Ein Feld in fester Form: `optional` steht nur, wenn es wahr ist, so gleichen sich gleichbedeutende Definitionen. */
function settled(field: ComponentField): ComponentField {
  const { optional: wanted, ...rest } = field
  return wanted ? { ...rest, optional: true } : rest
}

/**
 * Liest eine Definition: Form, doppelte IDs, feste Form. `base` ist der Pfad der Definition in der Eingabe
 * (`/definition` bei define_component), damit der Fehler auf das Feld des Aufrufs zeigt.
 */
export function readDefinition(
  raw: unknown,
  base = ''
): { definition: ComponentDefinition } | Refusal<'invalid_input'> {
  const read = v.safeParse(componentDefinitionSchema, raw)
  if (!read.success) return inputBreach(read.issues, base)
  const { fields } = read.output
  const field = repeatedAt(fields.map((each) => each.id))
  if (field >= 0) return breach(`${base}/fields/${field}/id`, 'unique_ids')
  for (const [index, each] of fields.entries()) {
    if (!('options' in each)) continue
    const option = repeatedAt(each.options.map((one) => one.id))
    if (option >= 0) return breach(`${base}/fields/${index}/options/${option}/id`, 'unique_ids')
  }
  return { definition: { ...read.output, fields: fields.map(settled) } }
}
