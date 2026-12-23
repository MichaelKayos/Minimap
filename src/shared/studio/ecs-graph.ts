import * as v from 'valibot'
import { markingDecision, type MarkingDecision } from './marking-rule'
import { simulateWorkflow } from './ecs-simulation'
import { simulationPlan } from './ecs-simulation-plan'

const kinds = ['title', 'target', 'status', 'confirm', 'result', 'scores', 'compare'] as const
type Port = 'text' | 'ref' | 'state' | 'scores'
export const connections: Record<(typeof kinds)[number], { input?: Port; output?: Port }> = {
  title: { output: 'text' },
  target: { input: 'text', output: 'ref' },
  status: { input: 'ref', output: 'state' },
  confirm: { input: 'state', output: 'state' },
  result: { input: 'state' },
  scores: { output: 'scores' },
  compare: { input: 'scores', output: 'state' }
}
const id = v.pipe(v.string(), v.regex(/^n[0-9]{1,9}$/))
const text = v.pipe(v.string(), v.maxLength(80))
const groupSchema = v.strictObject({
  version: v.literal(1),
  name: text,
  nodes: v.pipe(
    v.array(v.strictObject({ id, kind: v.picklist(kinds), name: text, value: text })),
    v.minLength(1),
    v.maxLength(24)
  ),
  edges: v.pipe(v.array(v.strictObject({ source: id, target: id })), v.maxLength(48))
})
export type RuleGroup = v.InferOutput<typeof groupSchema>
export type RuleNode = RuleGroup['nodes'][number]
export type RuleEdge = RuleGroup['edges'][number]

export function readGroup(raw: string) {
  if (raw.length > 64000) return
  const read = v.safeParse(v.pipe(v.string(), v.parseJson(), groupSchema), raw)
  if (!read.success) return
  const group = read.output
  const ids = new Set(group.nodes.map((n) => n.id))
  if (ids.size !== group.nodes.length || group.edges.some((e) => !ids.has(e.source) || !ids.has(e.target))) return
  return group
}

export function selection(graph: RuleGroup, ids: string[], name: string): RuleGroup {
  const chosen = new Set(ids)
  return {
    version: 1,
    name,
    nodes: graph.nodes.filter((n) => chosen.has(n.id)),
    edges: graph.edges.filter((e) => chosen.has(e.source) && chosen.has(e.target))
  }
}

export function insertGroup(graph: RuleGroup, group: RuleGroup): RuleGroup {
  const last = Math.max(0, ...graph.nodes.map((n) => Number(n.id.slice(1))))
  const mapping = new Map(group.nodes.map(({ id }, i) => [id, 'n' + (last + i + 1)]))
  return {
    ...graph,
    nodes: [...graph.nodes, ...group.nodes.map((n) => ({ ...n, id: mapping.get(n.id)! }))],
    edges: [
      ...graph.edges,
      ...group.edges.map((e) => ({ source: mapping.get(e.source)!, target: mapping.get(e.target)! }))
    ]
  }
}

export function example(marker: boolean): RuleGroup {
  const order: RuleNode['kind'][] = marker ? ['scores', 'compare', 'result'] : ['title', 'target', 'status', 'result']
  const nodes = order.map((kind, i) => ({ kind, name: '', value: '', id: 'n' + i }))
  return { version: 1, name: '', nodes, edges: nodes.slice(1).map((n, i) => ({ source: nodes[i]!.id, target: n.id })) }
}

function cyclic(edges: RuleEdge[], edge: RuleEdge) {
  const seen = new Set<string>()
  const queue = [edge.target]
  while (queue.length) {
    const id = queue.pop()!
    if (id === edge.source) return true
    if (seen.has(id)) continue
    seen.add(id)
    for (const e of edges) if (e.source === id) queue.push(e.target)
  }
  return false
}

export function problem(graph: RuleGroup, edge: RuleEdge): 'cycle' | 'type' | 'branch' | undefined {
  const a = graph.nodes.find((n) => n.id === edge.source)
  const b = graph.nodes.find((n) => n.id === edge.target)
  if (cyclic(graph.edges, edge)) return 'cycle'
  if (!a || !b || !connections[a.kind].output || connections[a.kind].output !== connections[b.kind].input) return 'type'
  if (graph.edges.filter((e) => e.source === edge.source || e.target === edge.target).length > 1) return 'branch'
  return undefined
}

export function pathOf(graph: RuleGroup) {
  for (const edge of graph.edges) {
    const reason = problem(graph, edge)
    if (reason) return { reason } as const
  }
  const path: RuleNode[] = []
  let node = graph.nodes.find((n) => !connections[n.kind].input)
  while (node && path.length < graph.nodes.length) {
    path.push(node)
    const id = graph.edges.find((e) => e.source === node?.id)?.target
    node = graph.nodes.find((n) => n.id === id)
  }
  if (path.length !== graph.nodes.length || path.at(-1)?.kind !== 'result') return { reason: 'incomplete' } as const
  return { path }
}

interface Probe {
  top: number
  second: number | undefined
  keyed: boolean
  gap: number
}
export function previewRule(path: RuleNode[], probe: Probe, revision: number) {
  let result: MarkingDecision | 'passed' | 'failed' = 'passed'
  const signals = path.map((node, i) => {
    if (node.kind === 'compare') result = markingDecision(probe.top, probe.second, probe.keyed, probe.gap)
    if (['title', 'target', 'status'].includes(node.kind) && !node.value.trim()) result = 'failed'
    return { at: i * 100, node: node.id, name: node.kind, data: { result }, confirm: node.kind === 'confirm' }
  })
  return simulateWorkflow(
    simulationPlan(
      path.map((n) => n.id),
      String(revision)
    ),
    signals
  )
}
