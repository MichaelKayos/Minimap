import * as v from 'valibot'
import { taskSettingsSchema } from '@src/shared/workflows/settings'
import { describe, expect, it } from 'vitest'
import { readWorkflow, type WorkflowDefinition, type WorkflowNode } from '@src/shared/workflows/model'
import { validateWorkflow } from '@src/shared/workflows/validation'

const box = { x: 0, y: 0, width: 40, height: 40 }
const completed = { completion: 'confirmation' }
const start = { ...box, id: 's', kind: 'start' } as const
const end = { ...box, id: 'e', kind: 'end' } as const
const human = { ...box, id: 'review', kind: 'human', settings: completed } as const
const flow = (sourceId: string, targetId: string) => ({ id: sourceId + '-' + targetId, sourceId, targetId })
const graph: WorkflowDefinition = {
  id: 'workflow',
  name: 'Review',
  nodes: [start, human, end],
  lanes: [],
  flows: [flow('s', 'review'), flow('review', 'e')]
}
const withTask = (settings: Record<string, unknown>, kind: WorkflowNode['kind'] = 'human'): WorkflowDefinition => ({
  ...graph,
  nodes: [start, { ...human, kind, settings }, end]
})
const findings = (definition: WorkflowDefinition) =>
  validateWorkflow(definition).findings.map((f) => [f.elementId, f.code])

describe('Prüfung vor Veröffentlichung und produktivem Start', () => {
  it('verlangt genau einen Start im Hauptprozess und in jedem Teilprozess', () => {
    const duplicate = { ...start, id: 's2' }
    expect(findings({ ...graph, nodes: [...graph.nodes, duplicate] })).toContainEqual(['workflow', 'multipleStarts'])
    const sub = { ...box, id: 'review', kind: 'subprocess' } as const
    const nested = [
      { ...start, id: 'i', parentId: 'review' },
      { ...duplicate, parentId: 'review' }
    ]
    expect(findings({ ...graph, nodes: [start, end, sub, ...nested] })).toContainEqual(['review', 'multipleStarts'])
  })
  it.each(['onError', 'onTimeout'])('verlangt für %s eine eigene ausgehende Kante', (key) => {
    for (const value of ['weg', 's-review', 123])
      expect(findings(withTask({ ...completed, [key]: value }))).toContainEqual(['review', 'invalidReference'])
    expect(findings(withTask({ ...completed, [key]: 'review-e' }))).not.toContainEqual(['review', 'invalidReference'])
  })
  it.each(['artifact', 'command', 'ticket'])('verweigert %s als ungeprüftes Prompt-Kriterium', (rule) => {
    expect(findings(withTask({ completion: ['confirmation', rule] }, 'prompt'))).toContainEqual([
      'review',
      'unsupportedCompletion'
    ])
  })
  it('lässt einen vollständigen Ablauf und Hinweise allein zu', () => {
    expect(validateWorkflow(graph)).toEqual({ findings: [], canPublish: true, canStart: true })
    expect(validateWorkflow({ ...graph, name: '' })).toEqual({
      findings: [{ elementId: 'workflow', severity: 'warning', code: 'missingName' }],
      canPublish: true,
      canStart: true
    })
  })

  it('liest unvollständige Entwürfe und meldet fehlende Ereignisse je Teilprozess', () => {
    const draft = { ...graph, nodes: [{ ...box, id: 'sub', kind: 'subprocess' }], flows: [] } as const
    const result = readWorkflow(draft)
    if ('reason' in result) throw new Error(result.reason)
    expect(validateWorkflow(result.definition)).toMatchObject({ canPublish: false, canStart: false })
    expect(findings(result.definition)).toEqual(
      expect.arrayContaining([
        ['workflow', 'missingStart'],
        ['workflow', 'missingEnd'],
        ['sub', 'missingStart'],
        ['sub', 'missingEnd']
      ])
    )
  })

  it('unterscheidet unerreichbare Aufgaben von einem erreichbaren Kreis ohne Ausgang', () => {
    const nodes = [...graph.nodes, { ...human, id: 'einsam' }]
    const flows = [flow('s', 'review'), flow('review', 'review'), flow('einsam', 'e')]
    expect(findings({ ...graph, nodes, flows })).toEqual(
      expect.arrayContaining([
        ['einsam', 'unreachable'],
        ['review', 'openPath']
      ])
    )
    expect(findings({ ...graph, flows: [...graph.flows, flow('review', 'review')] })).toEqual([])
  })

  it('lässt einen vollständigen Teilprozess mit eigenem Start und Ende zu', () => {
    const nodes: WorkflowNode[] = [
      start,
      end,
      { ...box, id: 'review', kind: 'subprocess' },
      { ...start, id: 's2', parentId: 'review' },
      { ...end, id: 'e2', parentId: 'review' }
    ]
    expect(findings({ ...graph, nodes, flows: [...graph.flows, flow('s2', 'e2')] })).toEqual([])
    expect(findings(withTask({}, 'call'))).toContainEqual(['review', 'invalidReference'])
    expect(findings(withTask(completed, 'agent'))).toContainEqual(['review', 'invalidReference'])
  })

  it('prüft Projektdateien und JSON-Vorgaben und erhält andere Einstellungen', () => {
    const inputs = [
      { name: 'file', type: 'file', default: 'docs/test.md' },
      { name: 'payload', type: 'json', default: '{"a":1}' }
    ]
    const raw = { inputs, completion: ['artifact', 'confirmation'], effort: 'low' }
    expect(v.parse(taskSettingsSchema, raw)).toMatchObject(raw)
    expect(findings(withTask(raw))).toEqual([])
    for (const field of [
      { name: 'a', type: 'file', default: '../test' },
      { name: 'b', type: 'json', default: '{' }
    ]) {
      expect(findings(withTask({ ...raw, inputs: [field] }))).toContainEqual(['review', 'invalidSettings'])
    }
    expect(findings(withTask({ ...raw, taskList: [{ id: 'a' }, { id: 'a' }] }))).toContainEqual([
      'review',
      'duplicateId'
    ])
  })

  it('ordnet beschädigte Strukturverweise der Kante zu', () => {
    expect(findings({ ...graph, flows: [flow('s', 'falsch')] })).toContainEqual(['s-falsch', 'invalidReference'])
  })

  it.each(['human', 'agent', 'prompt', 'service'] as const)('fordert für %s eine Abschlussregel', (kind) => {
    expect(findings(withTask({}, kind))).toContainEqual(['review', 'missingCompletion'])
  })

  it('prüft Aufgabenlisten und Abhängigkeiten getrennt vom Sequenzfluss', () => {
    const taskList = [
      { id: 'a', dependsOn: ['b'] },
      { id: 'b', dependsOn: ['a'] }
    ]
    expect(findings(withTask({ ...completed, taskList }))).toContainEqual(['review', 'dependencyCycle'])
    expect(findings(withTask({ ...completed, dependsOn: ['review'] }))).toContainEqual(['review', 'dependencyCycle'])
    expect(findings(withTask({ ...completed, dependsOn: ['unbekannt'] }))).toContainEqual([
      'review',
      'invalidReference'
    ])
    expect(findings(withTask({ ...completed, taskList: [{ id: 'a' }, { id: 'b', dependsOn: ['a'] }] }))).toEqual([])
  })

  it('verbindet Startwerte, Variablen und Ausgaben typgerecht mit Eingaben, Vorlage und Bedingung', () => {
    const settings = {
      startFields: [{ name: 'ticket', type: 'string', required: true }],
      variables: [{ name: 'limit', type: 'number', default: 3 }]
    }
    const task = withTask(
      {
        ...completed,
        inputs: [{ name: 'topic', type: 'string', binding: 'start.ticket' }],
        outputs: [{ name: 'ok', type: 'boolean' }],
        prompt: '{{start.ticket}} / {{vars.limit}}',
        effort: 'low'
      },
      'prompt'
    )
    const valid = {
      ...task,
      settings,
      flows: [flow('s', 'review'), { ...flow('review', 'e'), condition: 'review.ok == true' }]
    }
    expect(findings(valid)).toEqual([])
    expect(valid.nodes[1]?.settings?.['effort']).toBe('low')
    expect(findings({ ...valid, settings: { startFields: [{ name: 'ticket', type: 'number' }] } })).toContainEqual([
      'review',
      'typeMismatch'
    ])
    expect(
      findings({ ...valid, settings: { variables: [{ name: 'v', type: 'boolean', default: 'ja' }] } })
    ).toContainEqual(['workflow', 'invalidSettings'])
  })

  it.each([
    [{ completion: 'frei' }, 'invalidSettings'],
    [{ ...completed, outputs: [{ name: 'x', type: 'script' }] }, 'invalidSettings'],
    [
      {
        ...completed,
        inputs: [
          { name: 'x', type: 'number' },
          { name: 'x', type: 'number' }
        ]
      },
      'invalidSettings'
    ],
    [{ ...completed, prompt: '{{start.fehlt}}' }, 'invalidReference'],
    [{ ...completed, prompt: '{{aufgabe(' }, 'invalidSettings']
  ])('meldet falsche Aufgabeneinstellungen am Element', (settings, code) => {
    expect(findings(withTask(settings))).toContainEqual(['review', code])
  })

  it.each([
    ['start.x == true', 'invalidReference'],
    ['eval(x)', 'invalidCondition']
  ])('prüft die Bedingung %s an der Kante', (condition, code) => {
    expect(findings({ ...graph, flows: [flow('s', 'review'), { ...flow('review', 'e'), condition }] })).toContainEqual([
      'review-e',
      code
    ])
  })
})
