import type { WorkflowDefinition, WorkflowFlow, WorkflowNode } from '../model'
import { externalRequest } from '../external'
import { serviceAction } from '../service'

/** Wie ein Schritt erreicht wird: im normalen Fluss, nur über einen Fehlerpfad, nur beim Abbrechen
 * (Kompensation) oder gar nicht über einen Fluss. */
type Reach = 'flow' | 'error' | 'cancel' | 'other'

export interface PlannedStep {
  node: WorkflowNode
  number: number
  reach: Reach
  /** Läuft in jedem Durchlauf ohne Fehler: auf keinem Zweig einer Entscheidung, auch sein Teilablauf nicht. */
  always: boolean
}

/** Wohin ein Fluss führt, durch Start, Ende und einfache Gateways hindurch. */
export type Target =
  | { kind: 'step'; number: number; back: boolean; joins: boolean }
  | { kind: 'end'; parentId: string | undefined; back: boolean }

export interface SkillPlan {
  steps: PlannedStep[]
  numberOf(id: string): number | undefined
  /** Die Flüsse im normalen Ablauf, ohne die Pfade für Fehler und Zeitablauf. */
  exits(node: WorkflowNode): WorkflowFlow[]
  target(flow: WorkflowFlow): Target
  flow(id: string): WorkflowFlow | undefined
  /** Flüsse zurück (Korrekturschleifen), in der Reihenfolge der Definition. */
  backFlows: WorkflowFlow[]
  part(subprocessId: string): { first: number; last: number } | undefined
}

export function compensatedBy(node: WorkflowNode): string | undefined {
  if (node.kind !== 'service') return undefined
  return serviceAction(node)?.compensates ?? externalRequest(node)?.compensates
}

function errorFlows(doc: WorkflowDefinition): Set<string> {
  const ids = new Set<string>()
  for (const node of doc.nodes) {
    for (const key of ['onError', 'onTimeout']) {
      const id = node.settings?.[key]
      if (typeof id === 'string') ids.add(id)
    }
  }
  return ids
}

interface Graph {
  doc: WorkflowDefinition
  errors: Set<string>
  back: Set<string>
  nodes: Map<string, WorkflowNode>
}

const outgoing = (g: Graph, id: string) => g.doc.flows.filter((f) => f.sourceId === id)
const normalExits = (g: Graph, id: string) => outgoing(g, id).filter((f) => !g.errors.has(f.id))

/** Start, Ende und Gateways mit höchstens einem Ausgang ohne Bedingung sind keine eigenen Schritte. */
function transparent(g: Graph, node: WorkflowNode) {
  if (node.kind === 'start' || node.kind === 'end') return true
  if (node.kind !== 'exclusive' && node.kind !== 'parallel') return false
  const exits = normalExits(g, node.id)
  return exits.length === 0 || (exits.length === 1 && exits[0]?.condition === undefined)
}

/** Tiefensuche ab den Starts: ein Fluss zu einem Knoten auf dem aktuellen Weg führt zurück. */
function preorder(g: Graph, nodes: WorkflowNode[]) {
  const order = new Map<string, number>()
  const path = new Set<string>()
  const inScope = new Set(nodes.map((n) => n.id))
  const visit = (id: string) => {
    order.set(id, order.size)
    path.add(id)
    const flows = outgoing(g, id).filter((f) => inScope.has(f.targetId))
    for (const flow of [...flows.filter((f) => !g.errors.has(f.id)), ...flows.filter((f) => g.errors.has(f.id))]) {
      if (path.has(flow.targetId)) g.back.add(flow.id)
      else if (!order.has(flow.targetId)) visit(flow.targetId)
    }
    path.delete(id)
  }
  for (const node of [...nodes.filter((n) => n.kind === 'start'), ...nodes]) if (!order.has(node.id)) visit(node.id)
  return order
}

/** Reihenfolge in einem Bereich: nach Abhängigkeiten der Flüsse vorwärts, bei Gleichstand der Tiefensuche
 * nach. So kommen Zweige einer Verzweigung nacheinander, das Zusammenführen danach. */
function scopeOrder(g: Graph, scope: string | undefined): WorkflowNode[] {
  const nodes = g.doc.nodes.filter((n) => n.parentId === scope)
  const order = preorder(g, nodes)
  const inScope = new Set(nodes.map((n) => n.id))
  const forward = g.doc.flows.filter((f) => inScope.has(f.sourceId) && inScope.has(f.targetId) && !g.back.has(f.id))
  const indegree = new Map(nodes.map((n) => [n.id, forward.filter((f) => f.targetId === n.id).length]))
  const ready = nodes.filter((n) => indegree.get(n.id) === 0)
  const result: WorkflowNode[] = []
  while (ready.length) {
    ready.sort((a, b) => (order.get(a.id) ?? 0) - (order.get(b.id) ?? 0))
    const next = ready.shift()
    if (!next) break
    result.push(next)
    for (const flow of forward.filter((f) => f.sourceId === next.id)) {
      const left = (indegree.get(flow.targetId) ?? 0) - 1
      indegree.set(flow.targetId, left)
      const target = g.nodes.get(flow.targetId)
      if (left === 0 && target) ready.push(target)
    }
  }
  return result
}

function spread(g: Graph, from: string[], seen: Map<string, Reach>, reach: Reach, withErrors: boolean) {
  const queue = [...from]
  for (const id of from) if (!seen.has(id)) seen.set(id, reach)
  while (queue.length) {
    const id = queue.shift() ?? ''
    for (const flow of outgoing(g, id)) {
      if ((!withErrors && g.errors.has(flow.id)) || seen.has(flow.targetId)) continue
      seen.set(flow.targetId, reach)
      queue.push(flow.targetId)
    }
  }
}

function reaches(g: Graph, scope: string | undefined): Map<string, Reach> {
  const nodes = g.doc.nodes.filter((n) => n.parentId === scope)
  const seen = new Map<string, Reach>()
  spread(
    g,
    nodes.filter((n) => n.kind === 'start').map((n) => n.id),
    seen,
    'flow',
    false
  )
  spread(g, [...seen.keys()], seen, 'error', true)
  const undo = nodes.filter((n) => compensatedBy(n) !== undefined && !seen.has(n.id)).map((n) => n.id)
  spread(g, undo, seen, 'cancel', true)
  return seen
}

/** Ein Knoten, an dem genau ein Ausgang gewählt wird: wie „Entscheide:“ in den Schritten. Parallele nehmen alle. */
const decides = (node: WorkflowNode, exits: WorkflowFlow[]) =>
  node.kind !== 'parallel' && (exits.length > 1 || exits[0]?.condition !== undefined)

/** Kann ein Knoten ohne `avoided` ans Ende kommen? Eine Entscheidung braucht einen solchen Ausgang vorwärts (nur
 * Bedingungen: auch keinen), sonst alle Ausgänge. Ein Fluss zurück führt nicht ans Ende; ein Durchlauf endet also. */
function canAvoid(g: Graph, node: WorkflowNode, exits: WorkflowFlow[], avoids: Set<string>) {
  const forward = exits.filter((f) => !g.back.has(f.id))
  if (decides(node, exits))
    return forward.some((f) => avoids.has(f.targetId)) || exits.every((f) => f.condition !== undefined)
  // Nur Flüsse zurück: eine Schleife, kein Ende.
  return (forward.length > 0 || exits.length === 0) && forward.every((f) => avoids.has(f.targetId))
}

/** Ob jeder Durchlauf eines Bereichs ohne Fehler über `avoided` führt (kleinster Fixpunkt). */
function unavoidable(g: Graph, nodes: WorkflowNode[], avoided: string): boolean {
  const inScope = new Set(nodes.map((n) => n.id))
  const exits = (id: string) => normalExits(g, id).filter((f) => inScope.has(f.targetId))
  const avoids = new Set<string>()
  for (let changed = true; changed;) {
    changed = false
    for (const node of nodes) {
      if (node.id === avoided || avoids.has(node.id) || !canAvoid(g, node, exits(node.id), avoids)) continue
      avoids.add(node.id)
      changed = true
    }
  }
  const starts = nodes.filter((n) => n.kind === 'start')
  return starts.length > 0 && starts.every((n) => !avoids.has(n.id))
}

interface Numbering {
  steps: PlannedStep[]
  parts: Map<string, number>
}

/** Nummeriert alle Schritte; ein Teilablauf steht vor seinen eigenen Schritten. */
function numberScope(g: Graph, scope: string | undefined, into: Numbering, inherited: boolean) {
  const { steps, parts } = into
  const reach = reaches(g, scope)
  const nodes = g.doc.nodes.filter((n) => n.parentId === scope)
  for (const node of scopeOrder(g, scope)) {
    if (transparent(g, node)) continue
    const always = inherited && reach.get(node.id) === 'flow' && unavoidable(g, nodes, node.id)
    steps.push({ node, number: steps.length + 1, reach: reach.get(node.id) ?? 'other', always })
    if (node.kind !== 'subprocess') continue
    const first = steps.length + 1
    numberScope(g, node.id, into, always)
    if (steps.length >= first) parts.set(node.id, first)
  }
}

function resolve(g: Graph, numbers: Map<string, number>, flow: WorkflowFlow): Target {
  let back = g.back.has(flow.id)
  let joins = false
  let id = flow.targetId
  const seen = new Set<string>()
  for (;;) {
    const number = numbers.get(id)
    if (number !== undefined) return { kind: 'step', number, back, joins }
    const node = g.nodes.get(id)
    const next = node && !seen.has(id) ? normalExits(g, id)[0] : undefined
    if (!node || !next) return { kind: 'end', parentId: node?.parentId, back }
    seen.add(id)
    if (node.kind === 'parallel' && g.doc.flows.filter((f) => f.targetId === id).length > 1) joins = true
    back ||= g.back.has(next.id)
    id = next.targetId
  }
}

export function planSkill(doc: WorkflowDefinition): SkillPlan {
  const g: Graph = { doc, errors: errorFlows(doc), back: new Set(), nodes: new Map(doc.nodes.map((n) => [n.id, n])) }
  const steps: PlannedStep[] = []
  const firsts = new Map<string, number>()
  numberScope(g, undefined, { steps, parts: firsts }, true)
  const numbers = new Map(steps.map((s) => [s.node.id, s.number]))
  const lastOf = (id: string): number => {
    const children = steps.filter((s) => s.node.parentId === id)
    const last = children.at(-1)
    return last ? (last.node.kind === 'subprocess' ? Math.max(last.number, lastOf(last.node.id)) : last.number) : 0
  }
  return {
    steps,
    numberOf: (id) => numbers.get(id),
    exits: (node) => normalExits(g, node.id),
    target: (flow) => resolve(g, numbers, flow),
    flow: (id) => doc.flows.find((f) => f.id === id),
    backFlows: doc.flows.filter((f) => g.back.has(f.id)),
    part: (id) => {
      const first = firsts.get(id)
      return first === undefined ? undefined : { first, last: lastOf(id) }
    }
  }
}
