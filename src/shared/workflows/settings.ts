import * as v from 'valibot'
import { referenceSchema, templateReferences } from './bindings'
import { factsOf, factsSchema } from './facts'
import { relativePath } from '../workflow/paths'

export const fieldName = v.pipe(v.string(), v.regex(/^[a-zA-Z_][\w-]*$/))
const valueTypes = {
  string: v.string(),
  number: v.pipe(v.number(), v.finite()),
  boolean: v.boolean(),
  file: v.pipe(
    v.string(),
    v.check((path) => relativePath(path) === path)
  ),
  json: v.pipe(v.string(), v.parseJson())
}

export function validFieldValue(type: keyof typeof valueTypes, value: unknown): boolean {
  return v.is(valueTypes[type], value)
}

const field = {
  name: fieldName,
  type: v.keyof(v.object(valueTypes)),
  required: v.optional(v.boolean()),
  default: v.optional(v.unknown())
}
const fieldSchema = v.looseObject(field)
export type WorkflowField = v.InferOutput<typeof fieldSchema>

/** Ein vertrauliches Feld nimmt keinen Wert aus einem Start: Er stünde offen im Laufjournal. */
export function confidential(field: WorkflowField): boolean {
  return !!(field['secret'] || field['sensitive'] || field['secretRef'])
}
function validFields(fields: WorkflowField[]) {
  if (new Set(fields.map((f) => f.name)).size !== fields.length) return false
  return fields.every((f) => f.default === undefined || validFieldValue(f.type, f.default))
}
const fields = v.optional(v.pipe(v.array(fieldSchema), v.check(validFields)), [])
const inputs = v.optional(
  v.pipe(
    v.array(v.looseObject({ ...field, binding: v.optional(referenceSchema) })),
    v.check((items) => validFields(items))
  ),
  []
)
const id = v.pipe(v.string(), v.regex(/^\S+$/u))
const dependencies = v.optional(v.array(id), [])
const task = v.looseObject({ id, dependsOn: dependencies })
const template = v.pipe(
  v.string(),
  v.check((text) => templateReferences(text) !== undefined)
)
const rule = v.picklist(['confirmation', 'result', 'artifact', 'command', 'ticket'])
const completion = v.union([rule, v.pipe(v.array(rule), v.nonEmpty()), factsSchema])

/** Andere Einstellungen gehören dem jeweiligen Inspektor und bleiben beim Lesen erhalten. JSON-Felder enthalten JSON-Text. */
export const definitionSettingsSchema = v.looseObject({ startFields: fields, variables: fields })
export const taskSettingsSchema = v.looseObject({
  inputs,
  humanFields: v.optional(fields),
  outputs: fields,
  prompt: v.optional(template),
  completion: v.optional(completion),
  dependsOn: dependencies,
  taskList: v.optional(v.array(task), [])
})
export type TaskSettings = v.InferOutput<typeof taskSettingsSchema>

/** Beginnt der Auftrag mit `/` oder `!`, sendet die App ihn nicht: Das Terminal läse ihn als Befehl. */
export function commandPrompt(prompt: string) {
  return /^[!/]/u.test(prompt.trim())
}

/** Interaktive Prompts haben keinen unabhängigen Prüfpfad für Artefakte, Befehle oder Tickets. */
function confirmedPrompt(completion: unknown): boolean {
  return (
    completion === 'confirmation' ||
    (Array.isArray(completion) && completion.length === 1 && completion[0] === 'confirmation')
  )
}

/** Womit ein Promptschritt enden kann: mit deiner Bestätigung oder durch geprüfte Fakten (workflows/73). */
export function promptCompletion(completion: unknown): boolean {
  return confirmedPrompt(completion) || factsOf(completion) !== undefined
}
