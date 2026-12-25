import * as v from 'valibot'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import {
  confidential,
  definitionSettingsSchema,
  validFieldValue,
  type WorkflowField
} from '../../../shared/workflows/settings'
import type { EngineValues } from '../../../shared/workflows/engine'
function valid(field: WorkflowField, entry: unknown): entry is EngineValues[string] {
  return !confidential(field) && validFieldValue(field.type, entry)
}

function resolveFields(
  prefix: 'start' | 'vars',
  fields: WorkflowField[],
  values: EngineValues,
  supplied: readonly string[] = []
): EngineValues | undefined {
  const result: EngineValues = {}
  for (const field of fields) {
    const key = prefix + '.' + field.name
    const entry = values[key] ?? field.default
    if (entry === undefined && (!field.required || supplied.includes(field.name))) continue
    if (!valid(field, entry)) return undefined
    result[key] = entry
  }
  return result
}

/**
 * Die Werte eines Laufs aus Eingaben und Vorgaben; `undefined`, wenn eine Pflichteingabe fehlt oder ein Wert nicht
 * passt. `supplied` nennt Startfelder, deren Wert erst das Ereignis bringt (workflows/72): Sie dürfen noch fehlen.
 */
export function inputs(definition: WorkflowDefinition, values: EngineValues, supplied: readonly string[] = []) {
  const config = v.safeParse(definitionSettingsSchema, definition.settings ?? {})
  if (!config.success) return undefined
  const { startFields, variables } = config.output
  const start = resolveFields('start', startFields, values, supplied)
  if (!start || !Object.keys(values).every((key) => Object.hasOwn(start, key))) return undefined
  const defaults = resolveFields('vars', variables, {})
  return defaults ? { ...start, ...defaults } : undefined
}
