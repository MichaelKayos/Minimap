import { describe, it, expect } from 'vitest'
import { m } from '@src/renderer/src/composables/use-i18n'
import { libraryTemplates } from '@src/renderer/src/workflows/library'
import {
  beginSimulation,
  simulate,
  scenarios,
  revisionTarget,
  atBreakpoint,
  type Scenario
} from '@src/renderer/src/workflows/simulation'
const examples = libraryTemplates(m().workflows.library)
function begin(scenario: Scenario, index = 0) {
  const run = beginSimulation(examples[index]!, scenario, {})
  if ('reason' in run) throw Error(run.reason)
  return run
}
function finish(initial: ReturnType<typeof begin>) {
  let current = initial
  for (let i = 0; i < 20; i++) {
    if (['completed', 'cancelled'].includes(current.state.status)) break
    current = simulate(current, current.incident ? 'resolve' : 'step')
  }
  return current
}
describe('Simulation über die Ablaufsteuerung', () => {
  it.each(scenarios)('führt das Szenario %s reproduzierbar ohne echte Aufträge aus', (scenario) => {
    const index = scenario === 'parallel' ? 2 : 0
    const run = begin(scenario, index)
    const next = simulate(run, 'step')
    expect(next).toEqual(simulate(begin(scenario, index), 'step'))
    expect(run.state.completed).toEqual([])
    if (scenario === 'parallel') expect(next.state.pending).toHaveLength(2)
    else if (scenario !== 'success') expect(next.incident).toBe(scenario)
    const current = finish(next)
    expect(current.state.status).toBe(scenario === 'compensation' ? 'cancelled' : 'completed')
    if (scenario === 'compensation') expect(current.compensated).toEqual(['task-0'])
  })
  it.each([0, 1, 2, 3, 4, 5])('führt die vollständige Bibliotheksvorlage %i bis ans Ende', (index) => {
    const run = finish(begin('success', index))
    expect(run.state.status).toBe('completed')
  })
  it('hält vor einer Aufgabe und ihrer Kante, geht zur Überarbeitung zurück und verwirft veraltete Ergebnisse', () => {
    const run = simulate(begin('success'), 'step')
    expect(atBreakpoint(run, new Set(['task-1']))).toBe(true)
    expect(atBreakpoint(run, new Set(['task-0-task-1']))).toBe(true)
    expect(revisionTarget(run)).toBe('task-0')
    const revised = simulate(run, 'revise')
    expect(revised.state.pending[0]?.nodeId).toBe('task-0')
    expect(revised.state.revision).toBe(1)
    expect(revised.state.completed).toEqual([])
  })
  it('verlangt nach unklarem Start den Abgleich statt automatisch fortzufahren', () => {
    const unknown = simulate(begin('interrupted'), 'step')
    expect(unknown.state.pending[0]?.status).toBe('unknown')
    expect(simulate(unknown, 'step')).toBe(unknown)
    expect(simulate(unknown, 'resolve').state.completed).toEqual(['task-0'])
  })
  it('führt ein eingebettetes Modell mit Beispielwerten aus und kehrt in den äußeren Ablauf zurück', () => {
    const box = { x: 0, y: 0, width: 72, height: 56 }
    const inside = { ...box, parentId: 'group' }
    const edge = (from: string, to: string) => ({ id: from + '-' + to, sourceId: from, targetId: to })
    const initial = beginSimulation(
      {
        id: 'w',
        name: 'Test',
        lanes: [],
        settings: { startFields: [{ name: 'count', type: 'number' }] },
        nodes: [
          { ...box, kind: 'start', id: 's' },
          { ...box, kind: 'subprocess', id: 'group' },
          { ...box, kind: 'end', id: 'end' },
          { ...inside, kind: 'start', id: 'nested' },
          {
            ...inside,
            kind: 'human',
            id: 'approval',
            settings: { completion: 'confirmation', outputs: [{ name: 'accepted', type: 'boolean' }] }
          },
          { ...inside, kind: 'end', id: 'closed' }
        ],
        flows: [
          edge('s', 'group'),
          edge('group', 'end'),
          edge('nested', 'approval'),
          { ...edge('approval', 'closed'), condition: 'approval.accepted == true' }
        ]
      },
      'success',
      { 'start.count': 4, 'approval.accepted': true }
    )
    if ('reason' in initial) throw Error(initial.reason)
    expect(initial.state.pending[0]?.nodeId).toBe('approval')
    const result = simulate(initial, 'step')
    expect(result.state.values).toMatchObject({ 'start.count': 4, 'approval.accepted': true })
    expect(result.state.status).toBe('completed')
  })
  it('weist einen leeren Entwurf ab', () => {
    expect(beginSimulation({ ...examples[0]!, nodes: [], flows: [] }, 'success', {})).toEqual({
      reason: 'invalidDefinition'
    })
  })
})

it('hält auch an der durchlaufenen Kante vor einer parallelen Verzweigung', () => {
  const initial = begin('parallel', 2)
  const edge = initial.doc.flows.find((flow) => flow.targetId === 'split')
  if (!edge) throw new Error('Verzweigung fehlt')
  const points = new Set([edge.id])
  expect(atBreakpoint(initial, points)).toBe(false)
  const next = simulate(initial, 'step')
  expect(atBreakpoint(next, points)).toBe(true)
  expect(atBreakpoint(next, new Set(['split']))).toBe(true)
  expect(atBreakpoint(simulate(next, 'step'), points)).toBe(false)
})
