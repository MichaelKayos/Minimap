import { factsSchema } from './facts'
import { triggerSchema, waitSchema } from './triggers'
import { secretName, usageSchema } from './effects'
import { externalSchema, externalRequest } from './external'
import { gitActionSchema } from './git'
import { serviceActionSchema, workflowCall } from './service'
import * as v from 'valibot'
import { storedCapabilityProfileSchema } from '../agent-provider'
import { relativePath } from '../workflow/paths'
import { readWorkflow, type WorkflowDefinition } from './model'
import type { ImportSummary } from '../contract/workflows'

const name = v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
const localFile = v.pipe(
  v.string(),
  v.check((path: string) => relativePath(path) === path)
)
const skill = v.pipe(name, v.regex(/^[a-zA-Z0-9_-]+$/))
const fields = v.optional(
  v.array(
    v.object({
      name,
      type: v.picklist(['string', 'number', 'boolean', 'json', 'file']),
      required: v.optional(v.boolean()),
      binding: v.optional(v.string())
    })
  )
)
const completion = v.picklist(['confirmation', 'result', 'artifact', 'command', 'ticket'])
// Nur deklarative Angaben. Insbesondere keine Feldwerte, Freigaben, Sitzungen, Schlüssel oder Laufstände.
const settings = v.object({
  action: v.optional(v.union([serviceActionSchema, gitActionSchema, externalSchema])),
  trigger: v.optional(triggerSchema),
  wait: v.optional(waitSchema),
  budget: v.optional(usageSchema),
  secretRefs: v.optional(v.array(secretName)),
  timeout: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1))),
  retries: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
  startFields: fields,
  variables: fields,
  inputs: fields,
  outputs: fields,
  humanFields: fields,
  dependsOn: v.optional(v.array(name)),
  taskList: v.optional(v.array(v.object({ id: name, dependsOn: v.optional(v.array(name)) }))),
  completion: v.optional(v.union([completion, v.array(completion), factsSchema])),
  rights: v.optional(storedCapabilityProfileSchema),
  isolation: v.optional(v.picklist(['worktree', 'workspace'])),
  onError: v.optional(name),
  onTimeout: v.optional(name),
  maxParallel: v.optional(v.number()),
  model: v.optional(name),
  effort: v.optional(name),
  prompt: v.optional(v.string()),
  skill: v.optional(skill),
  file: v.optional(localFile),
  documentation: v.optional(v.string()),
  description: v.optional(v.string())
})

/** Die Projektion wird für Export, Import und Vergleich identisch angewendet. */
export function portable(input: unknown): WorkflowDefinition | undefined {
  const read = readWorkflow(input)
  if ('reason' in read) return undefined
  const doc = read.definition
  for (const part of [doc, ...doc.nodes]) {
    if (!part.settings) continue
    const projected = v.safeParse(settings, part.settings)
    if (!projected.success) return undefined
    part.settings = projected.output
    if (projected.output.action?.kind === 'http' && (!('kind' in part) || !externalRequest(part))) return undefined
  }
  return doc
}

type Requirement = ImportSummary['requirements'][number]
function settingRequirements(raw: unknown, add: (kind: Requirement['kind'], source: unknown) => void) {
  const result = v.safeParse(settings, raw)
  if (!result.success) return
  const { skill, file, secretRefs, trigger, wait } = result.output
  add('skill', skill)
  add('file', file)
  for (const key of secretRefs ?? []) add('secret', key)
  for (const event of [trigger, wait]) {
    if (event && 'path' in event) add('file', event.path)
    if (event?.kind === 'completion') add('workflow', event.workflowId)
  }
}
export function requirements(doc: WorkflowDefinition) {
  const result: Requirement[] = []
  const add = (kind: Requirement['kind'], source: unknown) => {
    if (typeof source === 'string' && !result.some((r) => r.kind === kind && r.source === source))
      result.push({ kind, source })
  }
  for (const lane of doc.lanes) add('agent', lane.suggestedAgentId)
  for (const node of doc.nodes) if (node.kind === 'agent') add('agent', node.agentId)
  for (const part of [doc, ...doc.nodes]) {
    if (part.settings) settingRequirements(part.settings, add)
  }
  return result
}

export function calls(doc: WorkflowDefinition) {
  return doc.nodes.flatMap((node) => workflowCall(node) ?? [])
}

export function changedElements(before: WorkflowDefinition, after: WorkflowDefinition) {
  const changes: string[] = []
  if (before.name !== after.name || JSON.stringify(before.settings) !== JSON.stringify(after.settings))
    changes.push(after.id)
  const contents = (doc: WorkflowDefinition) =>
    new Map([...doc.nodes, ...doc.lanes, ...doc.flows].map((item) => [item.id, JSON.stringify(item)]))
  const old = contents(before)
  const next = contents(after)
  for (const id of new Set([...old.keys(), ...next.keys()])) {
    if (old.get(id) !== next.get(id)) changes.push((!old.has(id) ? '+ ' : !next.has(id) ? '− ' : 'Δ ') + id)
  }
  return changes
}
