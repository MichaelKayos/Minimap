import type { WorkflowDefinition, WorkflowLane, WorkflowNode } from '../../../shared/workflows/model'

/** In der Breite ab den Starts, jeden Knoten einmal, auch bei Schleifen. */
function columnsOf(nodes: WorkflowNode[], doc: WorkflowDefinition) {
  const columns = new Map<string, number>()
  const queue = nodes.filter((n) => n.kind === 'start').map((n) => n.id)
  for (const start of queue) columns.set(start, 0)
  const outgoing = new Map<string, string[]>()
  for (const edge of doc.flows) {
    const targets = outgoing.get(edge.sourceId) ?? []
    targets.push(edge.targetId)
    outgoing.set(edge.sourceId, targets)
  }
  for (const id of queue) {
    for (const target of outgoing.get(id) ?? []) {
      if (columns.has(target)) continue
      columns.set(target, columns.get(id)! + 1)
      queue.push(target)
    }
  }
  let last = 0
  for (const col of columns.values()) last = Math.max(last, col + 1)
  for (const node of nodes) if (!columns.has(node.id)) columns.set(node.id, last++)
  return columns
}

/** Bahnen teilen sich die Spalten, in jeder Bahn stehen parallele Aufgaben untereinander. */
export function arrange(doc: WorkflowDefinition, parentId: string | undefined) {
  const nodes = doc.nodes.filter((n) => n.parentId === parentId)
  const lanes = doc.lanes.filter((l) => l.parentId === parentId)
  if (!nodes.length) return doc
  const columns = columnsOf(nodes, doc)
  const positions = new Map<string, WorkflowLane>()
  let count = 0
  for (const column of columns.values()) count = Math.max(count, column + 1)
  let top = 40
  let width = 232
  for (const n of nodes) width = Math.max(width, n.width + 70)
  for (const lane of [...lanes, undefined]) {
    const rows = new Map<number, number>()
    let bottom = top + 160
    for (const n of nodes.filter((n) => n.laneId === lane?.id)) {
      const col = columns.get(n.id)!
      const y = rows.get(col) ?? top + 44
      positions.set(n.id, { ...n, x: 80 + col * width, y })
      rows.set(col, y + n.height + 60)
      bottom = Math.max(bottom, y + n.height + 40)
    }
    if (lane)
      positions.set(lane.id, {
        ...lane,
        x: 32,
        y: top,
        width: count * width + 48,
        height: bottom - top
      })
    top = bottom + 24
  }
  return {
    ...doc,
    nodes: doc.nodes.map((n) => ({ ...n, ...positions.get(n.id) })),
    lanes: doc.lanes.map((l) => positions.get(l.id) ?? l),
    flows: doc.flows.map((e) => (columns.has(e.sourceId) ? { ...e, waypoints: undefined } : e))
  }
}
