import { ref } from 'vue'
import * as v from 'valibot'

const recordSchema = v.strictObject({
  entity: v.pipe(v.string(), v.nonEmpty()),
  id: v.optional(v.pipe(v.number(), v.integer(), v.minValue(1))),
  revision: v.optional(v.number()),
  name: v.optional(v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(120))),
  values: v.optional(v.array(v.pipe(v.string(), v.maxLength(500))))
})
interface Entry {
  id: number
  entity: string
  name: string
  values: string[]
  revision: number
  fields: string[]
}
export const records = ref<Entry[]>([])
let serial = 0
export const fieldsFor = (components: string[]) => [
  ...new Set(
    components.flatMap((c) =>
      c
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean)
    )
  )
]
export function recordAction(op: string, input: unknown, available: { entity: string; component: string }[]) {
  const read = v.safeParse(recordSchema, input)
  if (!read.success) return { reason: 'invalid-input' }
  const { entity, id, name, values, revision } = read.output
  const types = available.filter((item) => item.entity === entity)
  if (!types.length) return { reason: 'unknown-entity' }
  const fields = fieldsFor(types.map((entry) => entry.component))
  const entries = records.value.filter((item) => item.entity === entity)
  const current = entries.find((item) => item.id === id)
  if (op === 'entries') return { entries, fields }
  if (op !== 'create' && !current) return { reason: 'missing' }
  if (op === 'read') return { entry: current }
  if (current && revision !== current.revision) return { reason: 'conflict' }
  if (op === 'delete') {
    records.value = records.value.filter((item) => item.id !== id)
    return { deleted: id }
  }
  if (!name || !values || fields.length !== values.length) return { reason: 'invalid-input' }
  if (op === 'create') {
    const entry = { id: ++serial, entity, name, values, revision: 1, fields }
    records.value.push(entry)
    return { entry }
  }
  if (!current) return { reason: 'missing' }
  current.name = name
  current.fields = fields
  current.values = values
  current.revision++
  return { entry: current }
}
