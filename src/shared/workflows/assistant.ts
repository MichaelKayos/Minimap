import * as v from 'valibot'
import { replaceWorkflow, type WorkflowHistory } from './edit'
import type { WorkflowDefinition, WorkflowNode, WorkflowFlow } from './model'
import { parseCondition, templateReferences } from './bindings'

const name = v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(200))
const key = v.pipe(name, v.regex(/^\S+$/))
const prompt = v.pipe(
  v.string(),
  v.trim(),
  v.nonEmpty(),
  v.maxLength(8000),
  v.check((value) => templateReferences(value) !== undefined)
)

/** Kleine deklarative Vorschläge, keine Befehle, Laufdaten oder Berechtigungen. */
export const assistantChange = v.variant('kind', [
  v.strictObject({
    kind: v.literal('task'),
    type: v.picklist(['prompt', 'agent', 'human']),
    name,
    after: v.optional(key),
    prompt: v.optional(prompt),
    agentId: v.optional(key),
    skill: v.optional(key)
  }),
  v.strictObject({ kind: v.literal('rename'), id: key, name }),
  v.strictObject({ kind: v.literal('instruction'), id: key, prompt }),
  v.strictObject({
    kind: v.literal('condition'),
    id: key,
    condition: v.pipe(
      v.string(),
      v.check((value) => !!parseCondition(value))
    )
  })
])
export const suggestionSchema = v.object({ id: key, change: assistantChange, unresolved: v.array(name) })
export type Suggestion = v.InferOutput<typeof suggestionSchema>
type Task = Extract<Suggestion['change'], { kind: 'task' }>

function task(change: Task, id: string, x: number, y: number): WorkflowNode {
  const settings = { completion: 'confirmation', prompt: change.prompt, skill: change.skill }
  const base = { id, name: change.name, x, y, width: 168, height: 86, settings }
  if (change.type === 'agent') return { ...base, kind: change.type, agentId: change.agentId }
  return { ...base, kind: change.type }
}

function begin(doc: WorkflowDefinition, change: Task, id: string) {
  const event = { y: 17, width: 52, height: 52 }
  const start: WorkflowNode = { ...event, id: id + '-start', kind: 'start', x: 0 }
  const end: WorkflowNode = { ...event, id: id + '-end', kind: 'end', x: 360 }
  return {
    ...doc,
    nodes: [start, task(change, id, 120, 0), end],
    flows: [
      { id: id + '-first', sourceId: start.id, targetId: id },
      { id: id + '-next', sourceId: id, targetId: end.id }
    ]
  }
}

/** Ohne explizites Ziel nur am eindeutigen Ende des Hauptprozesses ergänzen. */
function insertion(doc: WorkflowDefinition, after?: string) {
  if (after) {
    const edge = doc.flows.find((e) => e.id === after)
    if (edge) return edge
    const outgoing = doc.flows.filter((e) => e.sourceId === after)
    return outgoing.length === 1 ? outgoing[0] : undefined
  }
  const ends = doc.nodes.filter((n) => n.kind === 'end' && !n.parentId)
  const incoming = doc.flows.filter((e) => e.targetId === ends[0]?.id)
  return ends.length === 1 && incoming.length === 1 ? incoming[0] : undefined
}

function insert(doc: WorkflowDefinition, change: Task, id: string) {
  if (!doc.nodes.length && !change.after) return begin(doc, change, id)
  const edge = insertion(doc, change.after)
  if (!edge) return undefined
  const target = doc.nodes.find((n) => n.id === edge.targetId)
  if (!target) return undefined
  const added = task(change, id, target.x, target.y + target.height / 2 - 43)
  added.parentId = target.parentId
  added.laneId = target.laneId
  const nodes = doc.nodes.map((n) => (n.parentId === target.parentId && n.x >= target.x ? { ...n, x: n.x + 240 } : n))
  const flows: WorkflowFlow[] = doc.flows.map((e) => (e === edge ? { ...e, targetId: id, waypoints: undefined } : e))
  flows.push({ id: id + '-next', sourceId: id, targetId: target.id })
  return { ...doc, nodes: [...nodes, added], flows }
}

function proposed(doc: WorkflowDefinition, { change, id }: Suggestion) {
  switch (change.kind) {
    case 'task':
      return insert(doc, change, id)
    case 'rename': {
      const rename = <T extends { id: string }>(entry: T) =>
        entry.id === change.id ? { ...entry, name: change.name } : entry
      return { ...doc, nodes: doc.nodes.map(rename), lanes: doc.lanes.map(rename), flows: doc.flows.map(rename) }
    }
    case 'instruction':
      return {
        ...doc,
        nodes: doc.nodes.map((n) =>
          n.id === change.id && ['human', 'agent', 'prompt'].includes(n.kind)
            ? { ...n, settings: { ...n.settings, prompt: change.prompt } }
            : n
        )
      }
    case 'condition':
      return { ...doc, flows: doc.flows.map((e) => (e.id === change.id ? { ...e, condition: change.condition } : e)) }
  }
}
export function applySuggestion(history: WorkflowHistory, suggestion: Suggestion) {
  if (history.present.version || suggestion.unresolved.length) return { reason: 'unresolved' } as const
  const next = proposed(history.present, suggestion)
  if (!next || JSON.stringify(next) === JSON.stringify(history.present)) return { reason: 'invalid' } as const
  return replaceWorkflow(history, next)
}

type Finding = { id: string; code: 'cycle' | 'rights' | 'effort' | 'recovery' }
function cycles(doc: WorkflowDefinition) {
  const next = new Map<string, string[]>()
  for (const edge of doc.flows) {
    const targets = next.get(edge.sourceId) ?? []
    targets.push(edge.targetId)
    next.set(edge.sourceId, targets)
  }
  const done = new Set<string>()
  const path = new Set<string>()
  const found = new Set<string>()
  const stack = doc.nodes.map((n) => ({ id: n.id, exit: false }))
  while (stack.length) {
    const { id, exit } = stack.pop()!
    if (exit) {
      done.add(id)
      path.delete(id)
      continue
    }
    if (done.has(id)) continue
    if (path.has(id)) {
      found.add(id)
      continue
    }
    path.add(id)
    stack.push({ id, exit: true })
    for (const target of next.get(id) ?? []) stack.push({ id: target, exit: false })
  }
  return found
}

/** Lokale Hinweise. Die verbindliche Modellprüfung und Freigabe bleiben getrennt. */
export function qualityFindings(doc: WorkflowDefinition) {
  const issues: Finding[] = []
  for (const id of cycles(doc)) issues.push({ id, code: 'cycle' })
  for (const node of doc.nodes) {
    if (!['service', 'agent', 'prompt', 'call'].includes(node.kind)) continue
    const settings = { ...doc.settings, ...node.settings }
    if (settings['rights'] === 'full') issues.push({ id: node.id, code: 'rights' })
    if (settings['retries'] || ['high', 'xhigh', 'max'].includes(String(settings['effort'])))
      issues.push({ id: node.id, code: 'effort' })
    if (!settings['onError'] && !settings['compensation']) issues.push({ id: node.id, code: 'recovery' })
  }
  return issues
}
