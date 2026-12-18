import * as v from 'valibot'
import { templateReferences } from '../../../shared/workflows/bindings'
import type { WorkflowDefinition, WorkflowNode } from '../../../shared/workflows/model'
import { taskSettingsSchema, definitionSettingsSchema, type WorkflowField } from '../../../shared/workflows/settings'
import { relativePath } from '../../../shared/workflow/paths'

export const fieldTypes = ['string', 'number', 'boolean', 'file', 'json'] as const
const row = v.looseObject({
  name: v.string(),
  type: v.picklist(fieldTypes),
  required: v.optional(v.boolean()),
  binding: v.optional(v.string())
})
export type FormRow = v.InferOutput<typeof row>
export function readRows(input: unknown): FormRow[] | undefined {
  const parsed = v.safeParse(v.optional(v.array(row), []), input)
  return parsed.success ? parsed.output : undefined
}
export function validRows(rows: FormRow[]): boolean {
  return v.is(taskSettingsSchema.entries.inputs, rows)
}
export function exampleValue(type: WorkflowField['type'], text: string) {
  if (!text.trim()) return undefined
  switch (type) {
    case 'number':
      return Number.isFinite(Number(text)) ? Number(text) : undefined
    case 'boolean':
      return text === 'true' ? true : text === 'false' ? false : undefined
    case 'file':
      return relativePath(text) === text ? text : undefined
    case 'json':
      return v.is(v.pipe(v.string(), v.parseJson()), text) ? text : undefined
    case 'string':
      return text
  }
}
type Source = { key: string; type: WorkflowField['type'] }
export function fieldSources(doc: WorkflowDefinition, exclude: string): Source[] {
  const sources: Source[] = []
  function include(prefix: string, rows: WorkflowField[]) {
    for (const field of rows) {
      // Keine Geheimnisfelder, Vorgabewerte oder Laufdaten in die Vorschau übernehmen.
      if (field['secret'] || field['sensitive'] || field['secretRef']) continue
      sources.push({ key: prefix + '.' + field.name, type: field.type })
    }
  }
  const def = v.safeParse(definitionSettingsSchema, doc.settings ?? {})
  if (def.success) {
    include('start', def.output.startFields)
    include('vars', def.output.variables)
  }
  for (const node of doc.nodes) {
    if (node.id === exclude) continue
    const fields = v.safeParse(taskSettingsSchema.entries.outputs, node.settings?.['outputs'])
    if (fields.success) include(node.id, fields.output)
  }
  return sources
}

export function previewPrompt(
  prompt: string,
  sources: Source[],
  examples: ReadonlyMap<string, string>
): { text: string } | { reason: 'syntax' | 'invalid' | 'unknown' } {
  const keys = templateReferences(prompt)
  if (!keys) return { reason: 'syntax' }
  const values = new Map<string, string>()
  for (const key of keys) {
    const source = sources.find((item) => item.key === key)
    if (!source) return { reason: 'unknown' }
    const value = exampleValue(source.type, examples.get(key) ?? '')
    if (value === undefined) return { reason: 'invalid' }
    values.set(key, String(value))
  }
  return { text: prompt.replace(/\{\{([^{}]*)\}\}/gu, (_, key: string) => values.get(key.trim()) ?? '') }
}
type Settings = Record<string, unknown>
function update(current: Settings | undefined, patch: Settings) {
  const next = { ...current, ...patch }
  for (const key of Object.keys(patch)) if (patch[key] === undefined) delete next[key]
  return next
}
/** Die anderen Dienste des Ablaufs als mögliche Ziele der Rücknahme, mit Namen oder ID (infrastructure/27). */
export function previousServices(doc: WorkflowDefinition, node: WorkflowNode): { id: string; title: string }[] {
  return doc.nodes
    .filter((n) => n.kind === 'service' && n.id !== node.id)
    .map((n) => ({ id: n.id, title: n.name || n.id }))
}

export function applySettings(doc: WorkflowDefinition, id: string, patch: Settings) {
  if (doc.id === id) return { ...doc, settings: update(doc.settings, patch) }
  if (!doc.nodes.some((n) => n.id === id)) return doc
  return { ...doc, nodes: doc.nodes.map((n) => (n.id === id ? { ...n, settings: update(n.settings, patch) } : n)) }
}

export function setting(settings: Settings | undefined, key: string): string {
  const value = settings?.[key]
  return typeof value === 'string' || typeof value === 'number' ? String(value) : ''
}
export const completions = ['result', 'confirmation', 'artifact', 'command', 'ticket'] as const
export function completionRules(value: unknown) {
  const parsed = v.safeParse(taskSettingsSchema.entries.completion, value)
  if (!parsed.success || !parsed.output) return []
  return Array.isArray(parsed.output) ? parsed.output : [parsed.output]
}
export function skillName(path: string) {
  const parts = path.split('/')
  return parts.at(-1) === 'SKILL.md' ? parts.at(-2) : undefined
}
