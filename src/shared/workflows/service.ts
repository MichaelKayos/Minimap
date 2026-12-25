import * as v from 'valibot'
import { relativePath } from '../workflow/paths'
import { ticketTarget } from '../workflow/board-folders'
import { isRecord } from '../util/as-object'
import type { WorkflowNode } from './model'
import { taskSettingsSchema, type WorkflowField } from './settings'

const fixed = v.pipe(
  v.string(),
  v.nonEmpty(),
  v.maxLength(8192),
  v.check((s: string) => s === s.trim() && !s.includes('{{') && !s.includes('}}') && !s.includes('\0'))
)
const path = v.pipe(
  fixed,
  v.check((s: string) => relativePath(s) === s)
)
const ticket = v.pipe(
  path,
  v.check((s: string) => ticketTarget('.scratch', s) === s)
)
const script = v.pipe(path, v.regex(/^[a-zA-Z0-9._/-]+\.(?:js|cjs|mjs)$/))
const body = v.pipe(
  v.string(),
  v.maxLength(100000),
  v.check((s: string) => !s.includes('\0'))
)
const common = {
  timeoutMs: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(2147483647)), 60000),
  compensates: v.optional(fixed)
}
const shell = { ...common, cwd: v.optional(path) }
export const serviceActionSchema = v.variant('kind', [
  v.strictObject({ ...shell, kind: v.literal('command'), target: fixed }),
  v.strictObject({ ...shell, kind: v.literal('script'), target: script }),
  v.strictObject({
    ...common,
    kind: v.literal('file'),
    target: path,
    text: body,
    /** Statt einer neuen Datei: die Entscheidung dieses Gates als Zeile in die Tabelle unter der Überschrift. */
    decision: v.optional(v.strictObject({ nodeId: fixed, heading: v.pipe(fixed, v.regex(/^#{1,6} \S/)) }))
  }),
  v.strictObject({ ...common, kind: v.literal('ticket'), target: ticket, text: v.pipe(body, v.nonEmpty()) }),
  v.strictObject({
    ...common,
    kind: v.literal('message'),
    target: v.pipe(fixed, v.regex(/^(?:agent:[a-z0-9]+(?:-[a-z0-9]+)*|human:local)$/)),
    text: v.pipe(body, v.nonEmpty())
  }),
  v.strictObject({ ...common, kind: v.literal('workflow'), target: v.pipe(fixed, v.regex(/^[^\s@]+@[^\s@]+$/)) })
])
export type ServiceAction = v.InferOutput<typeof serviceActionSchema>
export function serviceAction(node: WorkflowNode) {
  if (node.kind !== 'service' && node.kind !== 'call') return undefined
  const raw =
    node.kind === 'call'
      ? { kind: 'workflow', target: (node.calledWorkflowId ?? '') + '@' + (node.calledVersion ?? '') }
      : node.settings?.['action']
  const result = v.safeParse(serviceActionSchema, raw)
  return result.success ? result.output : undefined
}

type Values = Record<string, string | number | boolean>
const json = v.pipe(v.string(), v.parseJson())
const types = {
  boolean: v.boolean(),
  number: v.pipe(v.number(), v.finite()),
  string: v.string(),
  file: path,
  json: v.pipe(
    v.string(),
    v.check((s: string) => v.is(json, s))
  )
}
function lookup(field: WorkflowField, values: Record<string, unknown>, input: boolean) {
  const key = input && typeof field['binding'] === 'string' ? field['binding'] : field.name
  if (Object.hasOwn(values, key)) return values[key]
  return input ? field.default : undefined
}

/** Bindungen sind Datenschlüssel. Werte werden weder als Code noch als Befehlszeile eingesetzt. */
function fields(rows: WorkflowField[], values: Record<string, unknown>, input: boolean): Values | undefined {
  const pairs: [string, string | number | boolean][] = []
  for (const field of rows) {
    const raw = lookup(field, values, input)
    if (raw === undefined && !field.required) continue
    const value = v.safeParse(types[field.type], raw)
    if (!value.success || field['sensitive'] || field['secret'] || field['secretRef']) return undefined
    pairs.push([field.name, value.output])
  }
  return Object.fromEntries(pairs)
}

/** Nur bereits messbare Abschlüsse dieses Dienstes. Menschliche Bestätigung braucht eine eigene Aufgabe. */
export function serviceCompletion(node: WorkflowNode, action: ServiceAction) {
  if (node.kind === 'call') return true
  const read = v.safeParse(taskSettingsSchema.entries.completion, node.settings?.['completion'])
  if (!read.success || !read.output) return false
  // Fakten am Pull Request prüft Minimap nur für Promptschritte (workflows/73).
  if (typeof read.output === 'object' && !Array.isArray(read.output)) return false
  const rules = Array.isArray(read.output) ? read.output : [read.output]
  const matches = {
    confirmation: false,
    result: true,
    command: action.kind === 'command' || action.kind === 'script',
    artifact: action.kind === 'file',
    ticket: action.kind === 'ticket'
  }
  return rules.every((rule) => matches[rule])
}

export function workflowCall(node: WorkflowNode) {
  if (node.kind === 'call') return { id: node.calledWorkflowId ?? '', version: node.calledVersion ?? '' }
  const action = serviceAction(node)
  if (action?.kind !== 'workflow') return undefined
  const [id = '', version = ''] = action.target.split('@')
  return { id, version }
}

export function serviceInputs(node: WorkflowNode, values: Record<string, unknown>) {
  const read = v.safeParse(taskSettingsSchema, node.settings ?? {})
  return read.success ? fields(read.output.inputs, values, true) : undefined
}

export function serviceOutputs(node: WorkflowNode, data: unknown): Values | undefined {
  const schema = v.safeParse(taskSettingsSchema.entries.outputs, node.settings?.['outputs'])
  if (!schema.success) return undefined
  if (!schema.output.length) return {}
  const parsed = typeof data === 'string' ? v.safeParse(json, data).output : data
  return isRecord(parsed) ? fields(schema.output, parsed, false) : undefined
}

/** Einzeltest mit Beispieldaten. Diese Funktion hat keinen Zugang zu Dateien, Prozessen oder Freigaben. */
export function servicePreview(node: WorkflowNode, values: Record<string, unknown>, example: string) {
  const action = serviceAction(node)
  if (!action) return { reason: 'action' } as const
  if (!serviceCompletion(node, action)) return { reason: 'completion' } as const
  const inputs = serviceInputs(node, values)
  if (!inputs) return { reason: 'input' } as const
  const outputs = serviceOutputs(node, example)
  if (!outputs) return { reason: 'output' } as const
  return { action, inputs, outputs }
}
