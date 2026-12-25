import { describe, it, expect } from 'vitest'
import { readBpmn, writeBpmn } from '@src/shared/workflows/bpmn'
import { editWorkflow } from '@src/shared/workflows/edit'
import type { WorkflowDefinition } from '@src/shared/workflows/model'

const fixtures = import.meta.glob<string>('../../../../../fixtures/workflows/*.bpmn', {
  query: '?raw',
  import: 'default',
  eager: true
})
const foreign = fixtures['../../../../../fixtures/workflows/review.bpmn'] ?? ''
const box = { x: 1.75, y: -10, width: 80, height: 42 }
const graph: WorkflowDefinition = {
  id: 'Workflow',
  name: 'A "B" & C',
  version: 'v2',
  settings: { input: [1, true] },
  nodes: [
    { ...box, id: 'Sub', kind: 'subprocess' },
    { ...box, id: 'Start', kind: 'start' },
    { ...box, id: 'Human', kind: 'human', parentId: 'Sub', laneId: 'Lane' },
    { ...box, id: 'Prompt', kind: 'prompt', settings: { prompt: '<tag>\n& <x/>' } },
    { ...box, id: 'Agent', kind: 'agent', agentId: 'agent:reviewer' },
    { ...box, id: 'Service', kind: 'service' },
    { ...box, id: 'Decision', kind: 'exclusive' },
    { ...box, id: 'Parallel', kind: 'parallel' },
    { ...box, id: 'Call', kind: 'call', calledWorkflowId: 'check', calledVersion: 'v3', parentId: 'Sub' },
    { ...box, id: 'End', kind: 'end' }
  ],
  lanes: [{ ...box, id: 'Lane', parentId: 'Sub', suggestedAgentId: 'agent:reviewer' }],
  flows: [
    {
      id: 'Outer',
      sourceId: 'Decision',
      targetId: 'Service',
      condition: 'x < 2 && y > 3',
      waypoints: [
        { x: 1, y: 2 },
        { x: 4, y: 5 },
        { x: 9, y: 2 }
      ]
    },
    { id: 'Inner', sourceId: 'Human', targetId: 'Call' }
  ]
}
function write(def: WorkflowDefinition) {
  const result = writeBpmn(def)
  if ('reason' in result) throw new Error(result.reason)
  return result.text
}
describe('BPMN-Austausch', () => {
  it('erhält alle Typen, Zuordnungen, Einstellungen, Bedingungen und Wegpunkte', () => {
    const xml = write(graph)
    expect(xml).toContain('xmlns:mm=')
    expect(xml).toContain('bpmndi:BPMNEdge')
    expect(xml).toContain('mm:settings')
    expect(readBpmn(xml)).toMatchObject({ definition: graph })
  })
  it.each([
    ['U+2028', '\u2028', '&#8232;'],
    ['U+0085', '\u0085', '&#133;'],
    ['einen Wagenrücklauf', '\r', '&#13;'],
    ['Wagenrücklauf und U+0085', '\r\u0085', '&#13;&#133;'],
    ['einen Zeilenumbruch', '\n', '&#10;'],
    ['einen Tabulator', '\t', '&#9;']
  ])('erhält %s in Namen, Einstellungen und Bedingungen', (_, char, written) => {
    const text = `a${char}b`
    const [flow] = graph.flows
    if (!flow) throw new Error('Verbindung fehlt')
    const definition = {
      ...graph,
      name: text,
      settings: { note: text },
      nodes: graph.nodes.map((node) => ({ ...node, name: text, settings: { note: text } })),
      flows: [{ ...flow, name: text, condition: text }]
    }
    const xml = write(definition)
    expect(xml).toContain(`name="a${written}b"`)
    expect(readBpmn(xml)).toMatchObject({ definition })
  })
  it('schreibt Text ohne Zeilenzeichen zeichengleich, damit Prüfsummen veröffentlichter Fassungen gelten', () => {
    const name = "Ä ß – „x“ \u00a0\u2029\u{1f600} 'y'"
    expect(write({ ...graph, name })).toContain(` name="${name}" mm:version="v2"`)
  })
  it('liest ein fremdes Modell, verschiebt eine Aufgabe und öffnet es erneut', () => {
    const imported = readBpmn(foreign)
    if ('reason' in imported) throw new Error(imported.reason)
    expect(imported.definition.nodes[1]).toMatchObject({ kind: 'human', x: 100.5 })
    const moved = editWorkflow(
      { present: imported.definition, past: [], future: [] },
      { kind: 'move', id: 'Check', x: 120, y: 20 }
    )
    if ('reason' in moved) throw new Error(moved.reason)
    const saved = writeBpmn(moved.present, imported.metadata)
    if ('reason' in saved) throw new Error(saved.reason)
    expect(saved.text).toContain('urn:example')
    expect(readBpmn(saved.text)).toMatchObject({ definition: moved.present })
  })
  it.each(['<foreign/>', '<extensionElements><other xmlns="urn:unknown"/></extensionElements>', '<!-- Kommentar -->'])(
    'weist unbekannte Inhalte ab (%s)',
    (content) => {
      expect(readBpmn(foreign.replace('</userTask>', content + '</userTask>'))).toEqual({ reason: 'unsupported' })
    }
  )
  it.each([
    '',
    '<a>',
    '<definitions/>',
    foreign.replace('</process>', ''),
    foreign.replace('targetRef="Check"', 'targetRef="missing"'),
    foreign.replace('x="0"', 'x="bad"'),
    foreign.replace('id="Check"', 'id="Start"'),
    foreign.replace('name="Check"', 'unknown="true"')
  ])('verwirft beschädigte oder nicht unterstützte Daten', (text) => {
    expect(readBpmn(text)).toHaveProperty('reason')
  })
  it('weist DTD und externe Entitäten vor dem Lesen ab', () => {
    expect(
      readBpmn(
        foreign.replace('<definitions', '<!DOCTYPE definitions [<!ENTITY ext SYSTEM "file:///ignored">]><definitions')
      )
    ).toEqual({ reason: 'xml' })
  })
  it('verhindert das Schreiben eines ungültigen Graphen', () => {
    expect(writeBpmn({ ...graph, nodes: [] })).toMatchObject({ reason: 'invalidReference' })
  })

  it('erlaubt leere Entwürfe ohne Diagramm, verwirft widersprüchliche Zuordnungen', () => {
    const minimal = foreign.slice(0, foreign.indexOf('<d:BPMNDiagram')) + '</definitions>'
    expect(readBpmn(minimal)).toMatchObject({ definition: { id: 'Review' } })
    expect(readBpmn(foreign.replace('>Next</incoming>', '>Other</incoming>'))).toEqual({ reason: 'unsupported' })
    expect(readBpmn(foreign.replace('bpmnElement="Review"', 'bpmnElement="Missing"'))).toEqual({
      reason: 'unsupported'
    })
    expect(readBpmn(foreign.replace('bpmnElement="Check"', 'bpmnElement="Start"'))).toEqual({ reason: 'unsupported' })
    expect(readBpmn(foreign.replace('bpmnElement="Next"', 'bpmnElement="Missing"'))).toEqual({ reason: 'unsupported' })
  })
  it('verwirft fremde Einstellungen und unbekannte Aufgabentypen', () => {
    const text = write(graph)
    expect(readBpmn(text.replace('mm:settings="', 'mm:settings="!'))).toEqual({ reason: 'unsupported' })
    expect(readBpmn(text.replace('mm:kind="agent"', 'mm:kind="other"'))).toEqual({ reason: 'unsupported' })
    expect(readBpmn(text.replace('>Human</bpmn:flowNodeRef>', '>Missing</bpmn:flowNodeRef>'))).toEqual({
      reason: 'unsupported'
    })
    expect(
      readBpmn(
        text.replace('>Human</bpmn:flowNodeRef>', '>Human</bpmn:flowNodeRef><bpmn:flowNodeRef>Human</bpmn:flowNodeRef>')
      )
    ).toEqual({ reason: 'unsupported' })
  })
  it.each(['process', 'serviceTask'])('nennt kaputtes JSON in den Einstellungen nicht unlesbares XML (%s)', (tag) => {
    const [before = '', after = ''] = write(graph).split(new RegExp(`(?<=<bpmn:${tag} [^>]*mm:settings=")`))
    expect(after).not.toBe('')
    expect(readBpmn(before + '!' + after)).toEqual({ reason: 'unsupported' })
  })
  it('verhindert das Schreiben von ungültigen XML-Zeichen und nicht serialisierbaren Einstellungen', () => {
    expect(writeBpmn({ ...graph, name: 'a\0b' })).toEqual({ reason: 'xml' })
    expect(writeBpmn({ ...graph, settings: { bad: 1n } })).toEqual({ reason: 'xml' })
  })
})

describe('Tief verschachtelte Teilabläufe', () => {
  const nested = (depth: number): WorkflowDefinition => ({
    id: 'Tief',
    name: 'Tief',
    settings: {},
    nodes: Array.from({ length: depth }, (_, i) => ({
      ...box,
      id: `N${i}`,
      name: `N${i}`,
      settings: {},
      kind: 'subprocess' as const,
      ...(i ? { parentId: `N${i - 1}` } : {})
    })),
    lanes: [],
    flows: []
  })

  it('schreibt nur, was sich wieder lesen lässt', () => {
    const shallow = writeBpmn(nested(400))
    expect('text' in shallow && 'definition' in readBpmn(shallow.text)).toBe(true)
    expect(writeBpmn(nested(500))).toEqual({ reason: 'xml' })
  })
})
