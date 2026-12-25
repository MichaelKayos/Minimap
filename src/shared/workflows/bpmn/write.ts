import {
  readWorkflow,
  type WorkflowDefinition,
  type WorkflowNode,
  type WorkflowFlow,
  type WorkflowProblem
} from '../model'
import { ns, screen, tasks, type BpmnMetadata } from './xml'

type Attributes = Record<string, string | number | undefined>
/**
 * Maskiert Text für XML. Was der Leser sonst in einen Zeilenumbruch oder ein Leerzeichen umwandelt, steht als
 * Zeichenverweis. Jeder andere Text bleibt zeichengleich: Der Name einer veröffentlichten Fassung ist ihre Prüfsumme.
 */
function escapeXml(value: string) {
  return value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll('\r', '&#13;')
    .replaceAll('\n', '&#10;')
    .replaceAll('\t', '&#9;')
    .replaceAll('\u0085', '&#133;')
    .replaceAll('\u2028', '&#8232;')
}
function tag(name: string, attributes: Attributes, content = '') {
  let result = '<' + name
  for (const [key, value] of Object.entries(attributes)) {
    if (value !== undefined) result += ' ' + key + '="' + escapeXml(String(value)) + '"'
  }
  return content ? result + '>' + content + '</' + name + '>' : result + '/>'
}

function layout(doc: WorkflowDefinition) {
  const shapes = [...doc.lanes, ...doc.nodes].map(({ id, x, y, width, height }) =>
    tag('bpmndi:BPMNShape', { bpmnElement: id }, tag('dc:Bounds', { x, y, width, height }))
  )
  const edges = doc.flows
    .filter((f) => f.waypoints)
    .map((f) =>
      tag(
        'bpmndi:BPMNEdge',
        { bpmnElement: f.id },
        f.waypoints?.map(({ x, y }) => tag('di:waypoint', { x, y })).join('')
      )
    )
  return tag('bpmndi:BPMNDiagram', {}, tag('bpmndi:BPMNPlane', { bpmnElement: doc.id }, [...shapes, ...edges].join('')))
}

function sequence(flow: WorkflowFlow, index: number) {
  return tag(
    'bpmn:sequenceFlow',
    { id: flow.id, name: flow.name, sourceRef: flow.sourceId, targetRef: flow.targetId, 'mm:order': index },
    flow.condition === undefined ? '' : tag('bpmn:conditionExpression', {}, escapeXml(flow.condition))
  )
}

function details(node: WorkflowNode): Attributes {
  switch (node.kind) {
    case 'agent':
      return { 'mm:kind': 'agent', 'mm:agentId': node.agentId }
    case 'prompt':
      return { 'mm:kind': 'prompt' }
    case 'call':
      return { calledElement: node.calledWorkflowId, 'mm:calledVersion': node.calledVersion }
    case 'start':
    case 'end':
    case 'human':
    case 'service':
    case 'exclusive':
    case 'parallel':
    case 'subprocess':
      return {}
  }
}

function processXml(doc: WorkflowDefinition, metadata: BpmnMetadata) {
  const names = new Map(Array.from(tasks, ([name, kind]) => [kind, name]))
  const parents = new Map(doc.nodes.map((node) => [node.id, node.parentId]))
  function scope(parentId?: string): string {
    const lanes = doc.lanes
      .map((lane, index) => {
        if (lane.parentId !== parentId) return ''
        const members = doc.nodes
          .filter((n) => n.laneId === lane.id)
          .map((n) => tag('bpmn:flowNodeRef', {}, escapeXml(n.id)))
        return tag(
          'bpmn:lane',
          { id: lane.id, name: lane.name, 'mm:suggestedAgentId': lane.suggestedAgentId, 'mm:order': index },
          members.join('')
        )
      })
      .join('')
    const nodes = doc.nodes
      .map((node, index) => {
        if (node.parentId !== parentId) return ''
        const name = names.get(node.kind) ?? 'serviceTask'
        return tag(
          'bpmn:' + name,
          {
            id: node.id,
            name: node.name,
            'mm:order': index,
            'mm:settings': JSON.stringify(node.settings),
            ...details(node)
          },
          node.kind === 'subprocess' ? scope(node.id) : ''
        )
      })
      .join('')
    const flows = doc.flows
      .map((flow, index) => (parents.get(flow.sourceId) === parentId ? sequence(flow, index) : ''))
      .join('')
    return (lanes ? tag('bpmn:laneSet', {}, lanes) : '') + nodes + flows
  }
  return tag(
    'bpmn:process',
    {
      id: doc.id,
      name: doc.name,
      isExecutable: metadata.isExecutable,
      'mm:version': doc.version,
      'mm:settings': JSON.stringify(doc.settings)
    },
    scope()
  )
}

export function writeBpmn(
  input: WorkflowDefinition,
  metadata: BpmnMetadata = { targetNamespace: ns.mm }
): { text: string } | WorkflowProblem | { reason: 'xml' } {
  const checked = readWorkflow(input)
  if ('reason' in checked) return checked
  const doc = checked.definition
  try {
    const namespaces = Object.fromEntries(Object.entries(ns).map(([prefix, uri]) => ['xmlns:' + prefix, uri]))
    const text =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      tag(
        'bpmn:definitions',
        { ...namespaces, id: metadata.id, targetNamespace: metadata.targetNamespace },
        processXml(doc, metadata) + layout(doc)
      ) +
      '\n'
    if (/[^\t\n\r\u0020-\ud7ff\ue000-\ufffd\u{10000}-\u{10ffff}]/u.test(text)) return { reason: 'xml' }
    // Tiefer verschachtelt, als der Leser annimmt: Das Speichern ergäbe eine Datei, die niemand mehr öffnen kann.
    if (!screen(text)) return { reason: 'xml' }
    return { text }
  } catch {
    return { reason: 'xml' }
  }
}
