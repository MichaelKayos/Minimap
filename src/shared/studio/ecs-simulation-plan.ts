import type { WorkflowDefinition } from '../workflows/model'

// Bereits aufgelöster Einzelpfad einer Regel. Die Knoten behalten ihre fachlichen Kennungen.
export function simulationPlan(ids: readonly string[], version: string): WorkflowDefinition {
  const box = { x: 0, y: 0, width: 20, height: 20 }
  const sequence = ['_start', ...ids, '_end']
  return {
    id: 'preview',
    name: 'preview',
    version,
    lanes: [],
    nodes: [
      { ...box, id: '_start', kind: 'start' },
      ...ids.map((id) => ({ ...box, id, kind: 'service' as const, settings: { completion: 'result' } })),
      { ...box, id: '_end', kind: 'end' }
    ],
    flows: sequence.slice(1).map((targetId, i) => ({ id: '_flow' + i, sourceId: sequence[i]!, targetId }))
  }
}
