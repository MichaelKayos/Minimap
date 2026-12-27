import * as v from 'valibot'

const id = v.pipe(v.string(), v.regex(/^\S+$/))
const coordinate = v.pipe(
  v.number(),
  v.check((value: number) => Number.isFinite(value))
)
const length = v.pipe(coordinate, v.gtValue(0))
const point = { x: coordinate, y: coordinate }
const label = { id, name: v.optional(v.string()) }
const shape = { ...label, ...point, width: length, height: length, parentId: v.optional(id) }
// Die fachlichen Einstellungen prüft die Modellprüfung vor Veröffentlichung oder Start.
const settings = v.optional(v.record(v.string(), v.unknown()))
const common = { ...shape, laneId: v.optional(id), settings }

const nodeSchema = v.variant('kind', [
  v.object({
    ...common,
    kind: v.picklist(['start', 'end', 'human', 'prompt', 'service', 'exclusive', 'parallel', 'subprocess'])
  }),
  v.object({ ...common, kind: v.literal('agent'), agentId: v.optional(id) }),
  v.object({ ...common, kind: v.literal('call'), calledWorkflowId: v.optional(id), calledVersion: v.optional(id) })
])
const laneSchema = v.object({ ...shape, suggestedAgentId: v.optional(id) })
const flowSchema = v.object({
  ...label,
  sourceId: id,
  targetId: id,
  condition: v.optional(v.string()),
  waypoints: v.optional(v.pipe(v.array(v.object(point)), v.minLength(2)))
})

/** Form des Entwurfs. readWorkflow prüft zusätzlich seine inneren Verweise. */
export const workflowDefinitionSchema = v.object({
  id,
  name: v.string(),
  version: v.optional(id),
  settings,
  nodes: v.array(nodeSchema),
  lanes: v.array(laneSchema),
  flows: v.array(flowSchema)
})

export type WorkflowDefinition = v.InferOutput<typeof workflowDefinitionSchema>
export type WorkflowNode = v.InferOutput<typeof nodeSchema>
export type WorkflowLane = v.InferOutput<typeof laneSchema>
export type WorkflowFlow = v.InferOutput<typeof flowSchema>

export type WorkflowProblem = { reason: 'shape' } | { reason: 'duplicateId' | 'invalidReference'; id: string }

// Nur die Einbettung muss einen Baum bilden. Schleifen im Sequenzfluss sind erlaubt.
function brokenParent(elements: (WorkflowNode | WorkflowLane)[], nodes: Map<string, WorkflowNode>) {
  const checked = new Set<string>()
  for (const item of elements) {
    const path = new Set<string>()
    let current: WorkflowNode | WorkflowLane = item
    while (current.parentId !== undefined && !checked.has(current.id)) {
      const parent = nodes.get(current.parentId)
      if (parent?.kind !== 'subprocess' || path.has(parent.id)) return current
      path.add(current.id)
      current = parent
    }
    for (const key of path) checked.add(key)
  }
  return undefined
}

function brokenReference(def: WorkflowDefinition) {
  const nodes = new Map(def.nodes.map((n) => [n.id, n]))
  const lanes = new Map(def.lanes.map((l) => [l.id, l]))
  const parent = brokenParent([...def.nodes, ...def.lanes], nodes)
  if (parent) return parent
  for (const node of def.nodes) {
    if (node.laneId === undefined) continue
    const lane = lanes.get(node.laneId)
    if (!lane || lane.parentId !== node.parentId) return node
  }
  return def.flows.find((flow) => {
    const source = nodes.get(flow.sourceId)
    const target = nodes.get(flow.targetId)
    return !source || !target || source.parentId !== target.parentId
  })
}

export function readWorkflow(input: unknown): { definition: WorkflowDefinition } | WorkflowProblem {
  const parsed = v.safeParse(workflowDefinitionSchema, input)
  if (!parsed.success) return { reason: 'shape' }
  const definition = parsed.output
  const seen = new Set<string>([definition.id])
  for (const item of [...definition.nodes, ...definition.lanes, ...definition.flows]) {
    if (seen.has(item.id)) return { reason: 'duplicateId', id: item.id }
    seen.add(item.id)
  }
  const broken = brokenReference(definition)
  return broken ? { reason: 'invalidReference', id: broken.id } : { definition }
}
