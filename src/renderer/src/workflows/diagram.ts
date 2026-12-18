import type { Point } from '../../../shared/canvas/geometry'
import { moveWorkflowElement, removeWorkflowElement } from '../../../shared/workflows/edit'
import type { WorkflowDefinition, WorkflowFlow, WorkflowNode, WorkflowLane } from '../../../shared/workflows/model'

export const elements = [
  'start',
  'human',
  'agent',
  'prompt',
  'service',
  'exclusive',
  'parallel',
  'call',
  'subprocess',
  'end',
  'lane'
] as const
export type ElementKind = (typeof elements)[number]
const fresh = () => `w_${crypto.randomUUID()}`

function dimensions(kind: ElementKind) {
  switch (kind) {
    case 'lane':
      return { width: 840, height: 180 }
    case 'start':
    case 'end':
      return { width: 52, height: 52 }
    case 'exclusive':
    case 'parallel':
      return { width: 64, height: 64 }
    case 'human':
    case 'agent':
    case 'prompt':
    case 'service':
    case 'call':
    case 'subprocess':
      return { width: 168, height: 86 }
  }
}

export function addElement(
  doc: WorkflowDefinition,
  kind: ElementKind,
  at: Point,
  parentId: string | undefined,
  from?: string
) {
  const box = { id: fresh(), ...dimensions(kind), ...at, parentId }
  if (kind === 'lane') return { ...doc, lanes: [...doc.lanes, box] }
  const lane = doc.lanes.find((l) => l.parentId === parentId && contains(l, box))
  const node: WorkflowNode = { ...box, kind, laneId: lane?.id }
  const updated = { ...doc, nodes: [...doc.nodes, node] }
  return from ? link(updated, from, node.id) : updated
}
function contains(l: WorkflowLane, box: WorkflowLane) {
  const x = box.x + box.width / 2
  const y = box.y + box.height / 2
  return x >= l.x && x <= l.x + l.width && y >= l.y && y <= l.y + l.height
}
function allowed(doc: WorkflowDefinition, sourceId: string, targetId: string) {
  const source = doc.nodes.find((n) => n.id === sourceId)
  const target = doc.nodes.find((n) => n.id === targetId)
  return (
    source &&
    target &&
    source !== target &&
    source.kind !== 'end' &&
    target.kind !== 'start' &&
    source.parentId === target.parentId
  )
}
export function link(doc: WorkflowDefinition, sourceId: string, targetId: string) {
  if (!allowed(doc, sourceId, targetId)) return doc
  return { ...doc, flows: [...doc.flows, { id: fresh(), sourceId, targetId }] }
}
export function changeFlow(
  doc: WorkflowDefinition,
  id: string,
  patch: Partial<Pick<WorkflowFlow, 'sourceId' | 'targetId' | 'condition'>>
) {
  const edge = doc.flows.find((e) => e.id === id)
  if (!edge) return doc
  const next = { ...edge, ...patch }
  if (next.sourceId !== edge.sourceId || next.targetId !== edge.targetId) {
    if (!allowed(doc, next.sourceId, next.targetId)) return doc
    delete next.waypoints
  }
  return { ...doc, flows: doc.flows.map((e) => (e === edge ? next : e)) }
}
export function withLaneMembers(doc: WorkflowDefinition, ids: string[]) {
  const chosen = new Set(ids)
  for (const node of doc.nodes) if (node.laneId && chosen.has(node.laneId)) chosen.add(node.id)
  return [...chosen]
}

export function moveElements(doc: WorkflowDefinition, ids: string[], dx: number, dy: number) {
  let result = doc
  const chosen = new Set(withLaneMembers(doc, ids))
  for (const item of [...doc.nodes, ...doc.lanes]) {
    if (!chosen.has(item.id)) continue
    result = moveWorkflowElement(result, { kind: 'move', id: item.id, x: item.x + dx, y: item.y + dy }) ?? result
  }
  return result
}
export function deleteElements(doc: WorkflowDefinition, ids: string[]) {
  return ids.reduce((state, id) => removeWorkflowElement(state, id) ?? state, doc)
}

/** Nur Verbindungen innerhalb der Kopie übernehmen, auch im eingebetteten Teilprozess. */
export function copyElements(doc: WorkflowDefinition, ids: string[]) {
  const selected = new Set(withLaneMembers(doc, ids))
  const shapes = [...doc.nodes, ...doc.lanes]
  for (const id of selected) for (const item of shapes) if (item.parentId === id) selected.add(item.id)
  return {
    documentId: doc.id,
    nodes: doc.nodes.filter((n) => selected.has(n.id)),
    lanes: doc.lanes.filter((l) => selected.has(l.id)),
    flows: doc.flows.filter((e) => selected.has(e.sourceId) && selected.has(e.targetId))
  }
}
export function pasteElements(
  doc: WorkflowDefinition,
  copy: ReturnType<typeof copyElements>,
  parentId: string | undefined,
  offset = 32
) {
  if (doc.id !== copy.documentId || (!copy.nodes.length && !copy.lanes.length)) return doc
  const ids = new Map([...copy.nodes, ...copy.lanes].map((n) => [n.id, fresh()]))
  const clone = <T extends WorkflowLane>(n: T) => {
    const inside = n.parentId && ids.has(n.parentId)
    const delta = inside ? 0 : offset
    return {
      ...n,
      id: ids.get(n.id)!,
      parentId: (n.parentId && ids.get(n.parentId)) || parentId,
      x: n.x + delta,
      y: n.y + delta
    }
  }
  const nodes = copy.nodes.map((n) => ({ ...clone(n), laneId: n.laneId ? ids.get(n.laneId) : undefined }))
  const flows = copy.flows.map((e) => ({
    ...e,
    id: fresh(),
    sourceId: ids.get(e.sourceId)!,
    targetId: ids.get(e.targetId)!,
    waypoints: undefined
  }))
  return {
    ...doc,
    nodes: [...doc.nodes, ...nodes],
    lanes: [...doc.lanes, ...copy.lanes.map(clone)],
    flows: [...doc.flows, ...flows]
  }
}
