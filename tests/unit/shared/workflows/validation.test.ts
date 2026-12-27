import * as v from 'valibot'
import { ptyText } from '@src/shared/prompts/encode/terminal'
import { commandPrompt, taskSettingsSchema } from '@src/shared/workflows/settings'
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

describe('Schritte, die sicher blockieren (workflows/67)', () => {
  const prompt = (settings: Record<string, unknown>) => findings(withTask({ ...completed, ...settings }, 'prompt'))
  it.each(['/implement-ticket x', '  !git status', '/'])('meldet den nie gesendeten Auftrag %j', (text) => {
    expect(prompt({ prompt: text })).toContainEqual(['review', 'commandPrompt'])
  })
  it.each(['/x', '  !x', '\n/x', 'x', 'a/b!', '- /x'])('urteilt über %j wie das Senden ins Terminal', (text) => {
    expect(commandPrompt(text)).toBe('reason' in ptyText(text))
  })
  it('nimmt / und ! mitten im Auftrag an', () => {
    expect(prompt({ prompt: 'Lies src/main!' })).toEqual([])
  })
  it.each([
    [{ rights: 'full' }, true],
    [{ rights: 'edit' }, false],
    [{}, false],
    [{ session: 'previous', rights: 'edit' }, true],
    [{ session: 'previous', rights: 'full' }, false]
  ])('prüft Rechte und Session %j', (settings, wrong) => {
    expect(prompt(settings).some(([, code]) => code === 'sessionRights')).toBe(wrong)
  })

  /** Knoten nach ihrem ersten Buchstaben: p parallel, x exklusiv, sonst eine Aufgabe. */
  function joined(...edges: string[]) {
    const flows = edges.map((edge) => {
      const [from = '', to = ''] = edge.split('>')
      return flow(from, to)
    })
    const ids = new Set(flows.flatMap((f) => [f.sourceId, f.targetId]))
    const kinds = { p: 'parallel', x: 'exclusive' } as const
    const nodes = [...ids].map((id) => {
      if (id === 's') return start
      if (id === 'e') return end
      const kind = id.startsWith('p') ? kinds.p : id.startsWith('x') ? kinds.x : undefined
      return kind ? { ...box, id, kind } : { ...human, id }
    })
    return findings({ ...graph, nodes, flows }).filter(([, code]) => code === 'blockedJoin')
  }
  it.each([
    ['Schleife in die Aufteilung zurück', ['s>p1', 'p1>a', 'p1>b', 'a>p2', 'b>p2', 'p2>x1', 'x1>p1', 'x1>e']],
    ['Alternativen vor der Zusammenführung', ['s>x1', 'x1>a', 'x1>b', 'a>p1', 'b>p1', 'p1>e']],
    [
      'Alternativen innerhalb eines parallelen Wegs',
      ['s>p1', 'p1>a', 'p1>x1', 'x1>b', 'x1>c', 'a>p2', 'b>p2', 'c>p2', 'p2>e']
    ]
  ])('meldet: %s', (_, edges) => {
    expect(joined(...edges)).toHaveLength(1)
  })
  it.each([
    ['einfache Zusammenführung', ['s>p1', 'p1>a', 'p1>b', 'a>p2', 'b>p2', 'p2>e']],
    ['verschachtelt', ['s>p1', 'p1>a', 'p1>p2', 'p2>b', 'p2>c', 'b>p3', 'c>p3', 'p3>p4', 'a>p4', 'p4>e']],
    ['Wiederholung in einem Weg', ['s>p1', 'p1>a', 'p1>b', 'a>x1', 'x1>x2', 'x1>p2', 'x2>a', 'b>p2', 'p2>e']],
    ['Schleife vor der Aufteilung', ['s>x0', 'x0>p1', 'p1>a', 'p1>b', 'a>p2', 'b>p2', 'p2>x1', 'x1>x0', 'x1>e']]
  ])('lässt gültige Wege ohne Befund: %s', (_, edges) => {
    expect(joined(...edges)).toEqual([])
  })
})
