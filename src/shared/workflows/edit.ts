import type { Point } from '../canvas/geometry'
import {
  readWorkflow,
  type WorkflowDefinition,
  type WorkflowNode,
  type WorkflowFlow,
  type WorkflowLane,
  type WorkflowProblem
} from './model'

export interface WorkflowHistory {
  present: WorkflowDefinition
  past: WorkflowDefinition[]
  future: WorkflowDefinition[]
}

/** Ohne laneId bleibt die Zuordnung bestehen, null löst sie. */
type Move = Point & { kind: 'move'; id: string; laneId?: string | null }
type Change =
  | { kind: 'addNode'; node: WorkflowNode }
  | { kind: 'addLane'; lane: WorkflowLane }
  | { kind: 'connect'; flow: WorkflowFlow }
  | Move
  | { kind: 'remove'; id: string }
export type WorkflowEdit = Change | { kind: 'undo' } | { kind: 'redo' }

function moveEnds(flow: WorkflowFlow, key: string, delta: Point) {
  if (!flow.waypoints) return flow
  const last = flow.waypoints.length - 1
  const waypoints = flow.waypoints.map((p, i) => {
    if ((i === 0 && flow.sourceId === key) || (i === last && flow.targetId === key)) {
      return { x: p.x + delta.x, y: p.y + delta.y }
    }
    return p
  })
  return { ...flow, waypoints }
}

export function moveWorkflowElement(doc: WorkflowDefinition, change: Move) {
  const { x, y, id, laneId } = change
  const node = doc.nodes.find((n) => n.id === id)
  if (!node) {
    if (laneId !== undefined || !doc.lanes.some((l) => l.id === id)) return undefined
    return { ...doc, lanes: doc.lanes.map((l) => (l.id === id ? { ...l, x, y } : l)) }
  }
  const moved = { ...node, x, y }
  if (laneId === null) delete moved.laneId
  else if (laneId !== undefined) moved.laneId = laneId
  const delta = { x: x - node.x, y: y - node.y }
  return {
    ...doc,
    nodes: doc.nodes.map((n) => (n === node ? moved : n)),
    flows: doc.flows.map((f) => moveEnds(f, id, delta))
  }
}

function descendants(doc: WorkflowDefinition, id: string) {
  const children = new Map<string, string[]>()
  for (const item of [...doc.nodes, ...doc.lanes]) {
    if (!item.parentId) continue
    const list = children.get(item.parentId) ?? []
    list.push(item.id)
    children.set(item.parentId, list)
  }
  const removed = new Set([id])
  // Der Set-Iterator besucht auch während der Schleife ergänzte IDs.
  for (const key of removed) {
    for (const child of children.get(key) ?? []) removed.add(child)
  }
  return removed
}

export function removeWorkflowElement(doc: WorkflowDefinition, id: string) {
  if (![...doc.nodes, ...doc.lanes, ...doc.flows].some((item) => item.id === id)) return undefined
  const removed = descendants(doc, id)
  const nodes = doc.nodes
    .filter((n) => !removed.has(n.id))
    .map((node) => {
      if (node.laneId !== id) return node
      const unassigned = { ...node }
      delete unassigned.laneId
      return unassigned
    })
  const lanes = doc.lanes.filter((l) => !removed.has(l.id))
  const flows = doc.flows.filter((f) => f.id !== id && !removed.has(f.sourceId) && !removed.has(f.targetId))
  return { ...doc, nodes, lanes, flows }
}

function applyChange(doc: WorkflowDefinition, change: Change): WorkflowDefinition | WorkflowProblem {
  switch (change.kind) {
    case 'addNode':
      return { ...doc, nodes: [...doc.nodes, change.node] }
    case 'addLane':
      return { ...doc, lanes: [...doc.lanes, change.lane] }
    case 'connect':
      return { ...doc, flows: [...doc.flows, change.flow] }
    case 'move':
      return moveWorkflowElement(doc, change) ?? { reason: 'invalidReference', id: change.id }
    case 'remove':
      return removeWorkflowElement(doc, change.id) ?? { reason: 'invalidReference', id: change.id }
  }
}

export function editWorkflow(
  history: WorkflowHistory,
  change: WorkflowEdit
): WorkflowHistory | WorkflowProblem | { reason: 'emptyHistory' } {
  const { past, present, future } = history
  if (change.kind === 'undo') {
    const previous = past.at(-1)
    return previous
      ? { past: past.slice(0, -1), present: previous, future: [...future, present] }
      : { reason: 'emptyHistory' }
  }
  if (change.kind === 'redo') {
    const next = future.at(-1)
    return next ? { past: [...past, present], present: next, future: future.slice(0, -1) } : { reason: 'emptyHistory' }
  }
  const updated = applyChange(present, change)
  if ('reason' in updated) return updated
  return replaceWorkflow(history, updated)
}

/** Mehrere zusammengehörige Änderungen bilden einen geprüften Schritt im Verlauf desselben Dokuments. */
export function replaceWorkflow(
  history: WorkflowHistory,
  updated: WorkflowDefinition
): WorkflowHistory | WorkflowProblem {
  if (updated.id !== history.present.id) return { reason: 'invalidReference', id: updated.id }
  const checked = readWorkflow(updated)
  if ('reason' in checked) return checked
  return { past: [...history.past, history.present], present: checked.definition, future: [] }
}
