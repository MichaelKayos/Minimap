/** Die Form der geprüften Bedingungen und ihre Modellprüfung (workflows/73). */
import { describe, expect, it } from 'vitest'
import { workflowCanvas as de } from '@src/shared/i18n/de/workflow-canvas'
import { workflowCanvas as en } from '@src/shared/i18n/en/workflow-canvas'
import { readDecisionId } from '@src/shared/workflows/decision'
import { factsOf, humanQuestion, meansFacts, readFactsMarker } from '@src/shared/workflows/facts'
import type { WorkflowDefinition, WorkflowNode } from '@src/shared/workflows/model'
import { portable } from '@src/shared/workflows/portable'
import { serviceCompletion } from '@src/shared/workflows/service'
import { automaticQuestion } from '@src/shared/workflows/triggers'
import { validateWorkflow } from '@src/shared/workflows/validation'
import { sid } from '@tests/fakes/session-id'

const box = { x: 0, y: 0, width: 40, height: 40 }
const green = { kind: 'checks-passed' }
const facts = { kind: 'facts', pull: '{{start.pr}}', minutes: 60, conditions: [green] }

function workflow(settings: Record<string, unknown>, kind: WorkflowNode['kind'] = 'prompt'): WorkflowDefinition {
  return {
    id: 'pflege',
    name: 'Pflege',
    lanes: [],
    settings: {
      startFields: [
        { name: 'pr', type: 'string' },
        { name: 'count', type: 'number' },
        { name: 'ready', type: 'boolean' }
      ]
    },
    nodes: [
      { ...box, id: 's', kind: 'start' },
      { ...box, id: 'job', kind, settings: { prompt: 'Prüfe', ...settings } },
      { ...box, id: 'e', kind: 'end' }
    ],
    flows: [
      { id: 'a', sourceId: 's', targetId: 'job' },
      { id: 'b', sourceId: 'job', targetId: 'e' }
    ]
  }
}
const codes = (settings: Record<string, unknown>, kind?: WorkflowNode['kind']) =>
  validateWorkflow(workflow(settings, kind)).findings.map(({ code }) => code)

describe('Geprüfte Bedingungen', () => {
  it.each([
    green,
    { kind: 'draft', draft: false },
    { kind: 'label', label: 'done' },
    { kind: 'review', verdict: 'approved' }
  ])('nimmt %j am genannten Pull Request', (condition) => {
    expect(codes({ completion: { ...facts, conditions: [condition] } })).toEqual([])
  })

  it('nimmt einen neuen Pull Request ohne Nummer, mit festem oder verwiesenem Branch', () => {
    for (const branch of ['feature/a', 'pflege/{{start.pr}}'])
      expect(codes({ completion: { kind: 'facts', minutes: 60, conditions: [{ kind: 'opened', branch }] } })).toEqual(
        []
      )
  })

  it.each([
    ['fehlende Frist', { ...facts, minutes: undefined }],
    ['Frist null', { ...facts, minutes: 0 }],
    ['leere Liste', { ...facts, conditions: [] }],
    ['unbekannte Bedingung', { ...facts, conditions: [{ kind: 'command', run: 'x' }] }],
    ['fehlender Pull Request', { ...facts, pull: undefined }],
    ['feste Nummer statt Verweis', { ...facts, pull: '42' }],
    ['zwei Verweise', { ...facts, pull: '{{start.pr}}{{start.pr}}' }],
    ['unbekannter Verweis', { ...facts, pull: '{{start.weg}}' }],
    ['unpassender Verweis', { ...facts, pull: '{{start.ready}}' }],
    [
      'unbekannter Verweis im Branch',
      { kind: 'facts', minutes: 5, conditions: [{ kind: 'opened', branch: '{{x.y}}' }] }
    ],
    ['Mischung mit Bestätigung', ['confirmation', facts]]
  ])('lehnt ab: %s', (_, completion) => {
    expect(meansFacts(completion)).toBe(true)
    expect(codes({ completion })).toEqual(['factsCompletion'])
  })

  it('lehnt Ausgaben, Formularfelder und andere Knoten ab, die niemand bestätigte', () => {
    const fields = [{ name: 'x', type: 'string' }]
    expect(codes({ completion: facts, outputs: fields })).toContain('factsCompletion')
    expect(codes({ completion: facts, humanFields: fields })).toContain('factsCompletion')
    expect(codes({ completion: facts }, 'human')).toContain('factsCompletion')
  })

  it('nennt bei gültigen Bedingungen eine andere falsche Einstellung nicht beim falschen Namen', () => {
    expect(codes({ completion: facts, outputs: 'falsch' })).toEqual(['invalidSettings'])
  })

  it('hat für den Befund einen Text in beiden Sprachen', () => {
    for (const { findings } of [de, en]) expect(findings.factsCompletion.length).toBeGreaterThan(5)
  })

  it('lässt die Bestätigung unverändert', () => {
    expect(codes({ completion: 'confirmation' })).toEqual([])
    expect(codes({ completion: ['confirmation'] })).toEqual([])
    expect(codes({ completion: 'result' })).toEqual(['unsupportedCompletion'])
    expect(meansFacts('confirmation')).toBe(false)
    expect(factsOf(['confirmation'])).toBeUndefined()
  })

  it('bleibt beim Export erhalten und ist kein Abschluss eines Dienstes', () => {
    const doc = workflow({ completion: facts })
    expect(portable(doc)?.nodes[1]?.settings?.['completion']).toEqual(facts)
    const [, node] = doc.nodes
    if (!node) throw new Error('Knoten fehlt')
    expect(serviceCompletion(node, { kind: 'command', command: 'x' } as never)).toBe(false)
  })
})

it('macht aus der eigenen Frage dieselbe an einen Menschen', () => {
  const own = { runId: 'r', revision: 0, invocationId: 2, nodeId: 'job', sessionId: sid('a') }
  const question = JSON.stringify({ facts: true, ...own, since: 1, due: 2 })
  expect(automaticQuestion(question)).toBe(true)
  expect(readDecisionId(question)).toBeUndefined()
  const marker = readFactsMarker(question)
  if (!marker) throw new Error('Frage nicht gelesen')
  expect(automaticQuestion(humanQuestion(marker))).toBe(false)
  expect(readDecisionId(humanQuestion(marker))).toEqual(own)
})
