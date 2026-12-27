import * as v from 'valibot'
import { ecsObjectSchema, ecsRevisionSchema } from './ecs-identity'
import type { createEcsRegistry } from './ecs-registry'

const { id, type } = ecsObjectSchema.entries
const { revision } = ecsRevisionSchema.entries
const node = v.strictObject({ id, raw: v.string() })
const edge = v.strictObject({ id, from: id, to: id })
const graph = v.pipe(
  v.strictObject({ nodes: v.array(node), edges: v.array(edge) }),
  v.check(({ nodes, edges }) => {
    const ids = new Set(nodes.map((item) => item.id))
    if (!edges.every((item) => ids.has(item.from) && ids.has(item.to))) return false
    for (const item of edges) ids.add(item.id)
    return ids.size === nodes.length + edges.length
  })
)
const content = { graph, origin: v.picklist(['manual', 'proposal', 'copy']) }
const snapshot = v.strictObject({ ...content, revision, parent: v.nullable(revision) })
export const ecsExpectedSchema = v.strictObject({ revision, version: v.pipe(v.string(), v.nonEmpty()) })
export const ecsEditSchema = v.pipe(
  v.strictObject({ ...content, expected: v.nullable(ecsExpectedSchema), selection: v.array(id) }),
  v.check(({ graph, selection }) => {
    const ids = new Set([...graph.nodes, ...graph.edges].map((item) => item.id))
    return selection.every((item) => ids.has(item))
  })
)

// Die Position ist die unveränderliche Revisionsnummer. Ein Zweig zeigt
// auf eine frühere Fassung. Auch jeder Kopfwechsel erhöht die Generation.
export const ecsHistorySchema = v.pipe(
  v.string(),
  v.parseJson(),
  v.strictObject({
    schema_version: v.literal(1),
    id,
    type,
    generation: revision,
    head: revision,
    revisions: v.array(snapshot)
  }),
  v.check(
    ({ head, generation, revisions }) =>
      head <= revisions.length &&
      generation >= revisions.length &&
      revisions.every(
        (item, i) =>
          item.revision === i + 1 && (i === 0 ? item.parent === null : item.parent !== null && item.parent <= i)
      )
  )
)
type Graph = v.InferOutput<typeof graph>
type Registry = ReturnType<typeof createEcsRegistry>

// Auch beim Entfernen und bei Kopfwechseln dürfen unbekannte Blöcke
// weder verschwinden noch durch eine bekannte Hauptversion ersetzt werden.
export function checkEcsChanges(registry: Registry, before: Graph | undefined, after: Graph) {
  const prior = new Map(before?.nodes.map((item) => [item.id, item.raw]))
  for (const item of after.nodes) {
    const previous = prior.get(item.id)
    prior.delete(item.id)
    if (previous === item.raw) continue
    for (const raw of previous === undefined ? [item.raw] : [previous, item.raw]) {
      const read = registry.read(raw)
      if ('reason' in read) return { reason: read.reason }
    }
  }
  for (const raw of prior.values()) {
    const read = registry.read(raw)
    if ('reason' in read) return { reason: read.reason }
  }
  return undefined
}
