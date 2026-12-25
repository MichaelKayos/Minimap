import type { Box, Point } from '../../canvas/geometry'
import { readWorkflow, type WorkflowProblem, type WorkflowDefinition } from '../model'
import { children, createReader, ns, parseDocument, tasks, type BpmnMetadata, type Reader } from './xml'

function coordinate(reader: Reader, e: Element, key: string) {
  const text = reader.attr(e, key)
  return text?.trim() ? Number(text) : NaN
}
function point(reader: Reader, e: Element) {
  return { x: coordinate(reader, e, 'x'), y: coordinate(reader, e, 'y') }
}

function readShapes(reader: Reader, plane: Element, boxes: Map<string, Box>) {
  for (const shape of reader.all(plane, 'BPMNShape', ns.bpmndi)) {
    reader.attr(shape, 'id')
    const id = reader.attr(shape, 'bpmnElement') ?? ''
    const bounds = reader.one(shape, 'Bounds', ns.dc)
    if (!bounds || boxes.has(id)) {
      reader.reject()
      continue
    }
    boxes.set(id, {
      ...point(reader, bounds),
      width: coordinate(reader, bounds, 'width'),
      height: coordinate(reader, bounds, 'height')
    })
  }
}

function diagram(reader: Reader, root: Element, processId: string) {
  const boxes = new Map<string, Box>()
  const lines = new Map<string, Point[]>()
  const diagram = reader.one(root, 'BPMNDiagram', ns.bpmndi)
  const plane = diagram && reader.one(diagram, 'BPMNPlane', ns.bpmndi)
  if (diagram) reader.attr(diagram, 'id')
  if (plane) {
    reader.attr(plane, 'id')
    if (reader.attr(plane, 'bpmnElement') !== processId) reader.reject()
    readShapes(reader, plane, boxes)
    for (const edge of reader.all(plane, 'BPMNEdge', ns.bpmndi)) {
      reader.attr(edge, 'id')
      const id = reader.attr(edge, 'bpmnElement') ?? ''
      if (lines.has(id)) reader.reject()
      lines.set(
        id,
        reader.all(edge, 'waypoint', ns.di).map((p) => point(reader, p))
      )
    }
  }
  return { boxes, lines }
}

/** Kaputtes JSON in `mm:settings` ist ein Fehler im Inhalt, nicht im XML: Der Leser weist ihn als `unsupported` ab. */
function configuration(reader: Reader, e: Element) {
  const text = reader.attr(e, 'mm:settings')
  if (text === undefined) return {}
  try {
    const settings: unknown = JSON.parse(text)
    return { settings }
  } catch {
    reader.reject()
    return {}
  }
}

function readKind(reader: Reader, e: Element, kind: string) {
  if (kind === 'call')
    return {
      kind,
      calledWorkflowId: reader.attr(e, 'calledElement'),
      calledVersion: reader.attr(e, 'mm:calledVersion')
    }
  if (kind !== 'service') return { kind }
  const type = reader.attr(e, 'mm:kind') ?? kind
  if (type === 'agent') return { kind: type, agentId: reader.attr(e, 'mm:agentId') }
  if (type !== 'prompt' && type !== 'service') reader.reject()
  return { kind: type }
}

function collect(reader: Reader, root: Element, process: Element) {
  const id = reader.attr(process, 'id') ?? ''
  const { boxes, lines } = diagram(reader, root, id)
  const nodes: unknown[] = [],
    flows: unknown[] = [],
    lanes: unknown[] = []
  const order = new Map<unknown, number>()
  const endpoints = new Map<string, { sourceId: string; targetId: string }>()
  const checks: { flow: string; node: string; end: 'sourceId' | 'targetId' }[] = []

  function add(items: unknown[], e: Element, item: unknown) {
    const index = reader.attr(e, 'mm:order')
    if (index !== undefined) order.set(item, Number(index))
    items.push(item)
  }
  function shape(e: Element, parentId: string | undefined) {
    const key = reader.attr(e, 'id') ?? ''
    const box = boxes.get(key) ?? { x: 120 * nodes.length, y: 0, width: 96, height: 64 }
    boxes.delete(key)
    return { id: key, name: reader.attr(e, 'name'), parentId, ...box }
  }
  function readLanes(scope: Element, parentId: string | undefined) {
    const members = new Map<string, string>()
    const set = reader.one(scope, 'laneSet')
    if (!set) return members
    reader.attr(set, 'id')
    for (const lane of reader.all(set, 'lane')) {
      const item = shape(lane, parentId)
      add(lanes, lane, { ...item, suggestedAgentId: reader.attr(lane, 'mm:suggestedAgentId') })
      for (const ref of reader.all(lane, 'flowNodeRef')) {
        const key = reader.value(ref).trim()
        if (members.has(key)) reader.reject()
        members.set(key, item.id)
      }
    }
    return members
  }
  function readFlows(scope: Element, local: Set<string>) {
    for (const flow of reader.all(scope, 'sequenceFlow')) {
      const key = reader.attr(flow, 'id') ?? ''
      const sourceId = reader.attr(flow, 'sourceRef') ?? ''
      const targetId = reader.attr(flow, 'targetRef') ?? ''
      if (!local.has(sourceId) || !local.has(targetId)) reader.reject()
      endpoints.set(key, { sourceId, targetId })
      const condition = reader.one(flow, 'conditionExpression')
      add(flows, flow, {
        id: key,
        name: reader.attr(flow, 'name'),
        sourceId,
        targetId,
        condition: condition && reader.value(condition),
        waypoints: lines.get(key)
      })
      lines.delete(key)
    }
  }
  function visit(scope: Element, parentId?: string) {
    const members = readLanes(scope, parentId)
    const local = new Set<string>()
    for (const e of children(scope)) {
      const kind = tasks.get(e.localName)
      if (e.namespaceURI !== ns.bpmn || !kind) continue
      reader.accept(e)
      const item = shape(e, parentId)
      add(nodes, e, {
        ...item,
        ...readKind(reader, e, kind),
        ...configuration(reader, e),
        laneId: members.get(item.id)
      })
      local.add(item.id)
      members.delete(item.id)
      for (const incoming of reader.all(e, 'incoming'))
        checks.push({ flow: reader.value(incoming).trim(), node: item.id, end: 'targetId' })
      for (const outgoing of reader.all(e, 'outgoing'))
        checks.push({ flow: reader.value(outgoing).trim(), node: item.id, end: 'sourceId' })
      if (kind === 'subprocess') visit(e, item.id)
    }
    if (members.size) reader.reject()
    readFlows(scope, local)
  }
  visit(process)
  if (boxes.size || lines.size || checks.some((c) => endpoints.get(c.flow)?.[c.end] !== c.node)) reader.reject()
  for (const items of [nodes, flows, lanes]) items.sort((a, b) => (order.get(a) ?? 0) - (order.get(b) ?? 0))
  return readWorkflow({
    id,
    name: reader.attr(process, 'name') ?? '',
    version: reader.attr(process, 'mm:version'),
    ...configuration(reader, process),
    nodes,
    flows,
    lanes
  })
}

export function readBpmn(
  text: string
): { definition: WorkflowDefinition; metadata: BpmnMetadata } | WorkflowProblem | { reason: 'xml' | 'unsupported' } {
  try {
    const doc = parseDocument(text)
    if (!doc) return { reason: doc === null ? 'unsupported' : 'xml' }
    const reader = createReader()
    const root = reader.one(doc, 'definitions')
    const process = root && reader.one(root, 'process')
    if (!root || !process) return { reason: 'unsupported' }
    const metadata = {
      id: reader.attr(root, 'id'),
      targetNamespace: reader.attr(root, 'targetNamespace') ?? ns.mm,
      isExecutable: reader.attr(process, 'isExecutable')
    }
    const parsed = collect(reader, root, process)
    if (!reader.complete(doc)) return { reason: 'unsupported' }
    return 'reason' in parsed ? parsed : { ...parsed, metadata }
  } catch {
    return { reason: 'xml' }
  }
}
