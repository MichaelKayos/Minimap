import { it, expect } from 'vitest'
import { applySuggestion, type Suggestion } from '@src/shared/workflows/assistant'
import type { WorkflowDefinition } from '@src/shared/workflows/model'

const box = { x: 0, y: 0, width: 60, height: 60 }
const definition: WorkflowDefinition = {
  id: 'w',
  name: 'Review',
  nodes: [
    { ...box, kind: 'start', id: 's' },
    { ...box, x: 200, kind: 'human', id: 'review' },
    { ...box, x: 400, kind: 'end', id: 'e' }
  ],
  lanes: [],
  flows: [
    { id: 'one', sourceId: 's', targetId: 'review' },
    { id: 'two', sourceId: 'review', targetId: 'e' }
  ]
}

function suggest(change: Suggestion['change'], present = definition) {
  return applySuggestion({ present, past: [], future: [] }, { id: 'neu', change, unresolved: [] })
}

it.each(['one', 's'])('fügt hinter %s über die gewählte Kante oder den eindeutigen Nachfolger ein', (after) => {
  const result = suggest({ kind: 'task', type: 'agent', agentId: 'agent:reviewer', name: 'Test', after })
  if ('reason' in result) throw Error(result.reason)
  expect(result.present.flows).toEqual([
    { id: 'one', sourceId: 's', targetId: 'neu' },
    definition.flows[1],
    { id: 'neu-next', sourceId: 'neu', targetId: 'review' }
  ])
  expect(result.present.nodes.at(-1)).toMatchObject({ kind: 'agent', agentId: 'agent:reviewer', x: 200 })
  expect(result.present.nodes[1]!.x).toBeGreaterThan(definition.nodes[1]!.x)
  expect(result.past).toEqual([definition])
})

it('ergänzt ohne Ziel nur vor dem eindeutigen Ende des Hauptprozesses', () => {
  const task = { kind: 'task', type: 'human', name: 'Freigeben' } as const
  const next = suggest(task)
  if ('reason' in next) throw Error(next.reason)
  expect(next.present.flows.at(-1)).toMatchObject({ sourceId: 'neu', targetId: 'e' })
  const fork = { ...definition, flows: [...definition.flows, { id: 'branch', sourceId: 's', targetId: 'e' }] }
  expect(suggest(task, fork)).toEqual({ reason: 'invalid' })
  expect(suggest({ ...task, after: 's' }, fork)).toEqual({ reason: 'invalid' })
  expect(suggest({ ...task, after: 'branch' }, fork)).toHaveProperty('present')
  const twoEnds: WorkflowDefinition = {
    ...definition,
    nodes: [...definition.nodes, { ...box, kind: 'end', id: 'extra' }]
  }
  expect(suggest(task, twoEnds)).toEqual({ reason: 'invalid' })
})

it('ändert Anweisung und Bedingung nur am angegebenen Ziel', () => {
  expect(suggest({ kind: 'instruction', id: 's', prompt: 'Text' })).toEqual({ reason: 'invalid' })
  const edited = suggest({ kind: 'instruction', id: 'review', prompt: 'Testen' })
  if ('reason' in edited) throw Error(edited.reason)
  expect(edited.present.nodes[1]?.settings?.['prompt']).toBe('Testen')
  const changed = suggest({ kind: 'condition', id: 'two', condition: 'vars.ok == true' })
  if ('reason' in changed) throw Error(changed.reason)
  expect(changed.present.flows[1]?.condition).toBe('vars.ok == true')
  expect(changed.present.flows[0]).toEqual(definition.flows[0])
})
