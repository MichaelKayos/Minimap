import { describe, expect, it } from 'vitest'
import { readWorkflow, type WorkflowDefinition, type WorkflowNode } from '@src/shared/workflows/model'

const box = { x: -1.25, y: 3, width: 100, height: 32 }
const graph: WorkflowDefinition = {
  id: 'wf',
  name: 'Beispiel',
  version: 'v2',
  settings: { startFields: [] },
  nodes: [
    { ...box, id: 's', kind: 'start' },
    { ...box, id: 'h', kind: 'human' },
    { ...box, id: 'p', kind: 'prompt' },
    { ...box, id: 'a', kind: 'agent', laneId: 'l', agentId: 'agent:reviewer', settings: { effort: 'low' } },
    { ...box, id: 'd', kind: 'service' },
    { ...box, id: 'x', kind: 'exclusive' },
    { ...box, id: 'g', kind: 'parallel' },
    { ...box, id: 'sub', kind: 'subprocess' },
    { ...box, id: 'c', kind: 'call', parentId: 'sub', calledWorkflowId: 'other', calledVersion: 'v1' },
    { ...box, id: 'e', kind: 'end' }
  ],
  lanes: [{ ...box, id: 'l', name: 'Review', suggestedAgentId: 'agent:reviewer' }],
  flows: [
    {
      id: 'f',
      sourceId: 'x',
      targetId: 'a',
      condition: 'ready',
      waypoints: [
        { x: 1, y: 2 },
        { x: 7, y: 8 }
      ]
    },
    { id: 'r', sourceId: 'a', targetId: 'x' }
  ]
}

describe('readWorkflow', () => {
  it('liest Layout, alle Knotenarten, Schleifen und Einstellungen auch im unvollständigen Entwurf', () => {
    expect(readWorkflow(graph)).toEqual({ definition: graph })
  })
  it.each([
    { ...graph, id: 's' },
    { ...graph, lanes: [{ ...box, id: 'f' }] },
    { ...graph, nodes: [...graph.nodes, graph.nodes[0]] }
  ])('verwirft doppelte IDs über alle Elemente hinweg', (input) => {
    expect(readWorkflow(input)).toMatchObject({ reason: 'duplicateId' })
  })
  it.each([{ width: 0 }, { y: Infinity }, { id: ' ' }, { kind: 'script' }])(
    'lehnt ungültige Form oder Geometrie ab',
    (patch) => {
      expect(readWorkflow({ ...graph, nodes: [{ ...box, kind: 'start', id: 's', ...patch }] })).toEqual({
        reason: 'shape'
      })
    }
  )
  it.each([{ laneId: 'unknown' }, { parentId: 'h' }, { parentId: 'absent' }, { parentId: 'sub', laneId: 'l' }])(
    'verwirft ungültige Zuordnungen',
    (patch) => {
      const node: WorkflowNode = { ...box, id: 'extra', kind: 'end', ...patch }
      expect(readWorkflow({ ...graph, nodes: [...graph.nodes, node] })).toEqual({
        reason: 'invalidReference',
        id: 'extra'
      })
    }
  )
  it('verhindert Zyklen in der Verschachtelung', () => {
    expect(
      readWorkflow({
        id: 'wf',
        name: '',
        lanes: [],
        flows: [],
        nodes: ['a', 'b'].map((id) => ({ ...box, id, kind: 'subprocess', parentId: id === 'a' ? 'b' : 'a' }))
      })
    ).toEqual({ reason: 'invalidReference', id: 'b' })
  })
  it.each(['c', 'l', 'absent'])('verbindet nur Knoten desselben Teilprozesses (%s)', (targetId) => {
    expect(readWorkflow({ ...graph, flows: [{ id: 'f', sourceId: 'a', targetId }] })).toEqual({
      reason: 'invalidReference',
      id: 'f'
    })
  })
})
