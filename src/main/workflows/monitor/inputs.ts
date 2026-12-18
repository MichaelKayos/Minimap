import * as v from 'valibot'
import type { WorkflowDefinition } from '../../../shared/workflows/model'
import { definitionSettingsSchema, validFieldValue, type WorkflowField } from '../../../shared/workflows/settings'
import type { EngineValues } from '../../../shared/workflows/engine'
function valid(field: WorkflowField, entry: unknown): entry is EngineValues[string] {
  if (field['secret'] || field['sensitive'] || field['secretRef']) return false
  return validFieldValue(field.type, entry)
}

function resolveFields(
  prefix: 'start' | 'vars',
  fields: WorkflowField[],
  values: EngineValues
): EngineValues | undefined {
  const result: EngineValues = {}
  for (const field of fields) {
    const key = prefix + '.' + field.name
    const entry = values[key] ?? field.default
    if (entry === undefined && !field.required) continue
    if (!valid(field, entry)) return undefined
    result[key] = entry
  }
  return result
}

export function inputs(definition: WorkflowDefinition, values: EngineValues) {
  const config = v.safeParse(definitionSettingsSchema, definition.settings ?? {})
  if (!config.success) return undefined
  const { startFields, variables } = config.output
  const start = resolveFields('start', startFields, values)
  if (!start || !Object.keys(values).every((key) => Object.hasOwn(start, key))) return undefined
  const defaults = resolveFields('vars', variables, {})
  return defaults ? { ...start, ...defaults } : undefined
}
