/**
 * Eingriffe vor Lauf und Aufgabe (architecture/136): was im Laufjournal steht und was ein Eingreifer ändern darf.
 *
 * - **Änderbare Felder** je Aufgabenart als Valibot-Schema (`TASK_FIELDS`), für den Lauf aus den Startfeldern der
 *   Definition (`runFieldsSchema`). Strikt: Ein anderes Feld (Rechte, Actor, Rechtemodus, Pfade, Ziel) scheitert.
 *   Grenzen nur enger: `maxSteps` höchstens der jetzige Wert.
 * - **Eintrag im Journal** (`interventionSchema`): je Eingreifer der Kette sein Ergebnis, der Grund einer Ablehnung,
 *   die Ursache eines Ausfalls, geänderte Felder mit altem und neuem Wert. Ein Wert, der ein Geheimnis enthält, steht
 *   nur als `hidden`.
 */
import * as v from 'valibot'
import {
  INTERCEPTOR_ID,
  REJECT_REASON,
  type InterceptTaskKind,
  type InterceptValue,
  type RunStep,
  type TaskStep
} from '../extension-api/intercept'
import { asObject, isRecord } from '../util/as-object'
import { templateReferences } from './bindings'
import { definitionSettingsSchema, validFieldValue } from './settings'
import type { WorkflowDefinition } from './model'

export const interceptorIdSchema = v.pipe(v.string(), v.maxLength(80), v.regex(INTERCEPTOR_ID))
const rejectReasonSchema = v.pipe(v.string(), v.maxLength(64), v.regex(REJECT_REASON))

/** Warum ein Eingreifer als ausgefallen gilt: keine Antwort in der Frist, Absturz, ungültige oder verbotene Antwort. */
const INTERCEPT_FAILURES = ['timeout', 'crash', 'invalid', 'forbidden', 'permission'] as const

/** So viele Zeichen eines alten oder neuen Werts stehen im Journal. */
const VALUE_CHARS = 2_000

const change = v.object({
  field: v.pipe(v.string(), v.maxLength(200)),
  before: v.optional(v.pipe(v.string(), v.maxLength(VALUE_CHARS))),
  after: v.optional(v.pipe(v.string(), v.maxLength(VALUE_CHARS))),
  hidden: v.optional(v.literal(true))
})
type InterventionChange = v.InferOutput<typeof change>

export const interventionSchema = v.object({
  interceptor: interceptorIdSchema,
  result: v.picklist(['allowed', 'changed', 'rejected', 'failed', 'skipped']),
  /** Vor welcher Aufgabe (Knoten); ohne: vor dem Lauf. */
  task: v.optional(v.pipe(v.string(), v.regex(/^\S+$/))),
  reason: v.optional(rejectReasonSchema),
  failure: v.optional(v.picklist(INTERCEPT_FAILURES)),
  changes: v.optional(v.array(change))
})
export type Intervention = v.InferOutput<typeof interventionSchema>

/** Ein Wert, wie er im Journal steht: Text unverändert, anderes als JSON, gekürzt. */
function shown(value: unknown): string | undefined {
  if (value === undefined) return undefined
  const text = typeof value === 'string' ? value : JSON.stringify(value)
  return text.slice(0, VALUE_CHARS)
}

/** Je geändertem Feld alter und neuer Wert; ein Geheimnis in einem der beiden nur als `hidden`. */
export function changesOf(
  before: Readonly<Record<string, unknown>>,
  after: Readonly<Record<string, unknown>>,
  secret: (text: string) => boolean
): InterventionChange[] {
  const fields = [...new Set([...Object.keys(before), ...Object.keys(after)])]
  return fields.flatMap((field): InterventionChange[] => {
    const old = shown(before[field])
    const next = shown(after[field])
    if (old === next) return []
    if ((old !== undefined && secret(old)) || (next !== undefined && secret(next))) return [{ field, hidden: true }]
    return [{ field, ...(old === undefined ? {} : { before: old }), ...(next === undefined ? {} : { after: next }) }]
  })
}

const promptText = v.pipe(
  v.string(),
  v.maxLength(100_000),
  v.check((text) => !!text.trim() && templateReferences(text) !== undefined)
)
const commitMessage = v.pipe(
  v.string(),
  v.maxLength(2_000),
  v.check((text) => !!text.trim() && !text.includes('\0'))
)

/** Die änderbaren Eingabefelder je Aufgabenart. Strikt: jedes andere Feld scheitert. */
export const TASK_FIELDS = {
  human: v.strictObject({}),
  prompt: v.strictObject({ prompt: v.optional(promptText) }),
  agent: v.strictObject({ prompt: v.optional(promptText) }),
  service: v.strictObject({ message: v.optional(commitMessage) }),
  call: v.strictObject({})
} as const satisfies Record<InterceptTaskKind, v.GenericSchema>

const steps = v.pipe(v.number(), v.safeInteger(), v.minValue(1))

/** Die änderbaren Felder eines Laufs: Eingaben nach den Startfeldern der Definition, die Schrittgrenze. */
export function runFieldsSchema(definition: WorkflowDefinition, origin: RunStep['origin']) {
  const config = v.safeParse(definitionSettingsSchema, definition.settings ?? {})
  const fields = config.success ? config.output.startFields : []
  const inputs = v.strictObject(
    Object.fromEntries(
      fields
        .filter((field) => !field['secret'] && !field['sensitive'] && !field['secretRef'])
        .map((field) => [
          field.name,
          v.optional(v.custom<InterceptValue>((value) => validFieldValue(field.type, value)))
        ])
    )
  )
  if (origin === 'fork') return v.strictObject({})
  if (origin === 'restart') return v.strictObject({ maxSteps: v.optional(steps) })
  return v.strictObject({ inputs: v.optional(inputs), maxSteps: v.optional(steps) })
}

type Fields = Readonly<Record<string, unknown>>

/**
 * Die Felder nach der Änderung, oder `undefined`, wenn sie verboten ist: ein Feld außerhalb des Schemas oder der
 * jetzigen Felder des Schritts, ein ungültiger Wert, eine Grenze, die weiter würde.
 */
export function changedFields(schema: v.GenericSchema, current: Fields, change: unknown): Fields | undefined {
  const read = v.safeParse(schema, change)
  if (!read.success) return undefined
  const parsed = asObject(read.output)
  const next: Record<string, unknown> = { ...current }
  for (const [field, value] of Object.entries(parsed)) {
    if (value === undefined) continue
    if (!Object.hasOwn(current, field)) return undefined
    if (field === 'maxSteps' && (typeof value !== 'number' || value > Number(current[field]))) return undefined
    next[field] = field === 'inputs' ? { ...asObject(current[field]), ...asObject(value) } : value
  }
  return next
}

/** Die änderbaren Felder einer Aufgabe mit ihrem jetzigen Wert, nur die, die der Knoten hat. */
export function taskFieldsOf(settings: Fields | undefined, kind: InterceptTaskKind): TaskStep['fields'] {
  const prompt = settings?.['prompt']
  if ((kind === 'prompt' || kind === 'agent') && typeof prompt === 'string') return { prompt }
  const action = settings?.['action']
  if (kind === 'service' && isRecord(action) && action['kind'] === 'git' && typeof action['message'] === 'string')
    return { message: action['message'] }
  return {}
}

/** Die Einstellungen eines Knotens mit den geänderten Feldern einer Aufgabe. */
export function withTaskFields(settings: Fields | undefined, fields: TaskStep['fields']): Record<string, unknown> {
  const next: Record<string, unknown> = { ...settings }
  if (fields.prompt !== undefined) next['prompt'] = fields.prompt
  const action = next['action']
  if (fields.message !== undefined && isRecord(action)) next['action'] = { ...action, message: fields.message }
  return next
}
