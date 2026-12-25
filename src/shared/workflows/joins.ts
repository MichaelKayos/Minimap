import type { WorkflowDefinition, WorkflowNode } from './model'

type Graph = Map<string, { id: string; target: string }[]>

function graphOf(def: WorkflowDefinition): Graph {
  const graph: Graph = new Map(def.nodes.map((node) => [node.id, []]))
  for (const flow of def.flows) graph.get(flow.sourceId)?.push({ id: flow.id, target: flow.targetId })
  return graph
}

/** Die Eingänge von `join`, die ein Weg über `flow` erreicht, ohne durch `from` oder `join` selbst zu laufen. */
function arrivals(graph: Graph, flow: { id: string; target: string }, from: string, join: string) {
  const found = new Set<string>()
  const seen = new Set([flow.id])
  const queue = [flow]
  for (const step of queue) {
    if (step.target === join) found.add(step.id)
    if (step.target === join || step.target === from) continue
    for (const next of graph.get(step.target) ?? []) {
      if (seen.has(next.id)) continue
      seen.add(next.id)
      queue.push(next)
    }
  }
  return found
}

/** Ein Knoten nimmt genau einen seiner Ausgänge; führen zwei nur zu verschiedenen Eingängen, fehlt immer einer. */
function alternatives(graph: Graph, node: WorkflowNode, join: string) {
  const sets = (graph.get(node.id) ?? []).map((flow) => arrivals(graph, flow, node.id, join)).filter((set) => set.size)
  const disjoint = (set: Set<string>, other: Set<string>) => ![...set].some((id) => other.has(id))
  return sets.some((set, index) => sets.slice(index + 1).some((other) => disjoint(set, other)))
}

/** Ob ein Weg `join` erreicht, auf dem jede parallele Aufteilung schon wieder zusammengeführt ist oder keine war. */
function unforked(graph: Graph, def: WorkflowDefinition, join: WorkflowNode) {
  const parallel = new Set(def.nodes.filter((node) => node.kind === 'parallel').map((node) => node.id))
  const queue = def.nodes
    .filter((node) => node.kind === 'start' && node.parentId === join.parentId)
    .map((node) => ({ id: node.id, depth: 0 }))
  const seen = new Set<string>()
  for (const { id, depth } of queue) {
    const key = `${depth} ${id}`
    // Tiefer als alle Verzweigungen zusammen führt nur eine Schleife.
    if (seen.has(key) || depth > parallel.size) continue
    seen.add(key)
    if (id === join.id && depth === 0) return true
    const outgoing = graph.get(id) ?? []
    const merged =
      parallel.has(id) && def.flows.filter((flow) => flow.targetId === id).length > 1 ? Math.max(0, depth - 1) : depth
    const next = parallel.has(id) && outgoing.length > 1 ? merged + 1 : merged
    queue.push(...outgoing.map((flow) => ({ id: flow.target, depth: next })))
  }
  return false
}

/**
 * Parallele Zusammenführungen, die sicher blockieren (workflows/67): Der Lauf wartet dort auf jeden Eingang, und zwar
 * auf Wege aus derselben parallelen Aufteilung (`join` in `engine/routing.ts`).
 */
export function blockedJoins(def: WorkflowDefinition) {
  const graph = graphOf(def)
  const choosing = def.nodes.filter((node) => node.kind !== 'parallel' && (graph.get(node.id)?.length ?? 0) > 1)
  return def.nodes
    .filter((node) => node.kind === 'parallel' && def.flows.filter((flow) => flow.targetId === node.id).length > 1)
    .filter((node) => unforked(graph, def, node) || choosing.some((choice) => alternatives(graph, choice, node.id)))
    .map((node) => node.id)
}
