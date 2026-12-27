import * as v from 'valibot'

export const fieldKinds = ['text', 'number', 'date', 'status', 'reference'] as const
const id = v.pipe(v.string(), v.uuid())
const title = v.pipe(v.string(), v.trim(), v.nonEmpty())
const field = v.strictObject({
  id,
  title,
  kind: v.picklist(fieldKinds),
  required: v.boolean(),
  target: v.union([id, v.literal('')])
})
const type = v.strictObject({ id, title, fields: v.array(field) })
const entry = v.strictObject({
  id,
  type: id,
  title,
  revision: v.pipe(v.number(), v.safeInteger(), v.minValue(1)),
  values: v.record(id, v.string())
})
export { type as objectTypeSchema, entry as objectEntrySchema }
const document = v.strictObject({ types: v.array(type), entries: v.array(entry) })
export type ObjectModel = v.InferOutput<typeof document>
export type ObjectType = v.InferOutput<typeof type>
export type ObjectField = v.InferOutput<typeof field>
export type ObjectEntry = v.InferOutput<typeof entry>
function validModel({ types, entries }: ObjectModel) {
  const rows = [...types, ...entries, ...types.flatMap((t) => t.fields)]
  if (new Set(rows.map((r) => r.id)).size !== rows.length) return false
  const byType = new Map(types.map((t) => [t.id, t]))
  for (const item of types) {
    if (nameIssue(types, item) || item.fields.some((f) => fieldIssue(types, item.fields, f))) return false
  }
  for (const row of entries) {
    const item = byType.get(row.type)
    if (!item || !validEntry(entries, item, row)) return false
  }
  return true
}

export function validEntry(entries: ObjectEntry[], item: ObjectType, row: ObjectEntry) {
  const keys = new Set(item.fields.map((f) => f.id))
  return (
    Object.keys(row.values).every((key) => keys.has(key)) &&
    item.fields.every((f) => !valueIssue(entries, f, row.values[f.id]))
  )
}
const schema = v.pipe(v.string(), v.parseJson(), document, v.check(validModel))

export function readObjects(raw: string): ObjectModel | undefined {
  if (!raw) return { types: [], entries: [] }
  const parsed = v.safeParse(schema, raw)
  return parsed.success ? parsed.output : undefined
}

export function objectTypes(model: string) {
  return readObjects(model)?.types.map(({ id, title }) => ({ id, title })) ?? []
}

/** Nur typisierte, tatsächlich gesetzte Verweise zählen. Die zu löschende Zeile
 * selbst hinterlässt auch bei einem Selbstverweis keine verwaiste Kante. */
export function incomingReferences(model: ObjectModel, target: ObjectEntry) {
  const fields = new Map(
    model.types.map((type) => [type.id, type.fields.filter((f) => f.kind === 'reference' && f.target === target.type)])
  )
  return model.entries.flatMap((source) => {
    if (source.id === target.id) return []
    return (fields.get(source.type) ?? [])
      .filter((f) => source.values[f.id] === target.id)
      .map((f) => ({ entry: source.id, title: source.title, field: f.id, name: f.title }))
  })
}

export function newField(): ObjectField {
  return { id: crypto.randomUUID(), title: '', kind: 'text', required: false, target: '' }
}

export function nameIssue(rows: { id: string; title: string }[], row: { id: string; title: string }) {
  const key = row.title.trim().toLowerCase()
  if (!key) return 'required'
  if (rows.some((item) => item.id !== row.id && item.title.trim().toLowerCase() === key)) return 'duplicate'
}

export function fieldIssue(types: ObjectType[], fields: ObjectField[], item: ObjectField) {
  if (item.kind !== 'reference' && item.target) return 'reference'
  if (item.kind === 'reference' && !types.some((t) => t.id === item.target)) return 'reference'
  return nameIssue(fields, item)
}

export function valueIssue(entries: ObjectEntry[], f: ObjectField, value = '') {
  if (!value.trim()) return f.required ? 'required' : undefined
  if (f.kind === 'reference' && !entries.some((e) => e.type === f.target && e.id === value)) return 'reference'
  if (f.kind === 'number' && !Number.isFinite(Number(value))) return 'number'
  if (
    f.kind === 'date' &&
    !v.is(
      v.pipe(
        v.string(),
        v.isoDate(),
        v.check((x) => Number.isFinite(Date.parse(x)) && new Date(x).toISOString().startsWith(x))
      ),
      value
    )
  )
    return 'date'
  if (f.kind === 'status' && !['open', 'active', 'done'].includes(value)) return 'status'
}

function migrate(model: ObjectModel, draft: ObjectType, row: ObjectEntry) {
  const values = { ...row.values }
  const fields = new Map(draft.fields.map((f) => [f.id, f]))
  let changed = false
  for (const [key, value] of Object.entries(values)) {
    const f = fields.get(key)
    if (!f || valueIssue(model.entries, f, value)) {
      delete values[key]
      changed = true
    }
  }
  const missing = draft.fields.filter((f) => f.required && !values[f.id]?.trim())
  return { row: changed ? { ...row, revision: row.revision + 1, values } : row, changed, missing }
}

// Erst alle Auswirkungen anzeigen. Ohne Entscheidung wird kein Eintrag verändert.
export function planType(model: ObjectModel, draft: ObjectType) {
  const rows = model.entries.map((row) =>
    row.type === draft.id ? migrate(model, draft, row) : { row, changed: false, missing: [] }
  )
  const affected = rows.filter((r) => r.changed || r.missing.length).map((r) => r.row.title)
  const missing = new Set(rows.flatMap((r) => r.missing.map((f) => f.id)))
  const types = model.types.filter((t) => t.id !== draft.id)
  const invalid = nameIssue(types, draft) || draft.fields.some((f) => fieldIssue(model.types, draft.fields, f))
  const result = { types: [...types, draft], entries: rows.map((r) => r.row) }
  return {
    affected,
    missing,
    save: (confirmed: boolean) => {
      if (invalid || missing.size || (!confirmed && affected.length)) return undefined
      return JSON.stringify(result)
    }
  }
}
