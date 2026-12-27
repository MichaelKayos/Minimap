import type { Node, Edge } from '@xyflow/vue'
import { nearestSide } from '../../../shared/canvas/geometry'
import type { WorkflowDefinition, WorkflowLane, WorkflowNode, WorkflowFlow } from '../../../shared/workflows/model'
import { m } from '../composables/use-i18n'
import type { ElementKind } from './diagram'

type Actions = { select: (id: string, pointer?: boolean) => void; append: (id: string) => void }
export type ShapeData = {
  kind: ElementKind
  title: string
  label: string
  status?: string | undefined
  editable: boolean
  actions: Actions
}
export type LinkData = { flow: WorkflowFlow; label: string; select: (id: string) => void; marker: string }

function shape(
  item: WorkflowNode | WorkflowLane,
  kind: ElementKind,
  status: string | undefined,
  editable: boolean,
  actions: Actions
): Node<ShapeData> {
  const title = m().workflows.canvas.kinds[kind]
  const label = [title, item.name, status].filter(Boolean).join(' · ')
  const { id } = item
  // Importierte Ereignisse können rechteckige Maße haben. Ihr Mittelpunkt und der gespeicherte Rahmen bleiben.
  const diameter = kind === 'start' || kind === 'end' ? Math.min(item.width, item.height) : undefined
  const width = diameter ?? item.width
  const height = diameter ?? item.height
  const x = item.x + (item.width - width) / 2
  const y = item.y + (item.height - height) / 2
  return {
    id,
    type: 'process',
    position: { x, y },
    width,
    height,
    style: { width: width + 'px', height: height + 'px' },
    zIndex: kind === 'lane' ? -1 : 1,
    connectable: kind !== 'lane' && editable,
    ariaLabel: label,
    data: { kind, title: item.name || title, label, status, editable, actions }
  }
}
export function workflowGraph(
  doc: WorkflowDefinition,
  parent: string | undefined,
  editable: boolean,
  actions: Actions,
  statuses: Record<string, string>,
  marker: string
) {
  const visible = doc.nodes.filter((n) => n.parentId === parent)
  const nodes = [
    ...doc.lanes.filter((l) => l.parentId === parent).map((l) => shape(l, 'lane', undefined, editable, actions)),
    ...visible.map((n) => shape(n, n.kind, statuses[n.id], editable, actions))
  ]
  const byId = new Map(visible.map((n) => [n.id, n]))
  const edges: Edge<LinkData>[] = []
  for (const flow of doc.flows) {
    const from = byId.get(flow.sourceId)
    const to = byId.get(flow.targetId)
    if (!from || !to) continue
    const t = m().workflows.canvas
    const label = [t.sequence, from.name || t.kinds[from.kind], to.name || t.kinds[to.kind], flow.name, flow.condition]
      .filter(Boolean)
      .join(' · ')
    edges.push({
      id: flow.id,
      type: 'sequence',
      source: from.id,
      target: to.id,
      sourceHandle: nearestSide(from, to),
      targetHandle: nearestSide(to, from),
      ariaLabel: label,
      data: { flow, label, select: actions.select, marker }
    })
  }
  return { nodes, edges }
}
