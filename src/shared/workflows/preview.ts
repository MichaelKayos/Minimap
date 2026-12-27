import type { WorkflowDefinition } from './model'

export function workflowPreview(definition: WorkflowDefinition) {
  // Nur die Geometrie der obersten Ebene. Keine Prompts oder internen Einstellungen in der Galerie.
  const positions = new Map<string, number>()
  const nodes = definition.nodes
    .filter((n) => !n.parentId)
    .map(({ id, kind, x, y, width, height }, index) => {
      positions.set(id, index)
      return { kind, x, y, width, height }
    })
  const flows = definition.flows.flatMap((flow) => {
    const from = positions.get(flow.sourceId)
    const to = positions.get(flow.targetId)
    return from === undefined || to === undefined ? [] : [{ from, to }]
  })
  return { nodes, flows }
}
