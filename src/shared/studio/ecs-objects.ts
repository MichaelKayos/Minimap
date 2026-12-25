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
  const check = objectCheck(types, entries)
  return types.every(check.type) && entries.every((row) => check.links(row))
}

/**
 * Prüft jede Zeile eines Modells nach denselben Regeln wie `nameIssue`, `fieldIssue` und `valueIssue`, aber über
 * einmal gebaute Verzeichnisse: Das Modell kommt aus dem Projektordner, seine Prüfung wächst linear mit der Datei.
 */
export function objectCheck(types: ObjectType[], entries: ObjectEntry[]) {
  const uniqueType = uniqueNames(types)
  const byType = new Map(
    types.map((t) => [
      t.id,
      {
        fields: new Map(t.fields.map((f) => [f.id, f])),
        required: new Set(t.fields.filter((f) => f.required).map((f) => f.id))
      }
    ])
  )
  const entryIds = new Map<string, Set<string>>()
  for (const { id, type } of entries) {
    const ids = entryIds.get(type)
    if (ids) ids.add(id)
    else entryIds.set(type, new Set([id]))
  }
  const hasType = (id: string) => byType.has(id)
  const hasEntry = (type: string, id: string) => !!entryIds.get(type)?.has(id)
  return {
    type(row: ObjectType) {
      const uniqueField = uniqueNames(row.fields)
      return uniqueType(row) && row.fields.every((f) => validTarget(f, hasType) && uniqueField(f))
    },
    /** Die Einträge, auf die ein gültiger Eintrag verweist; `undefined`, wenn er ungültig ist. */
    links(row: ObjectEntry) {
      const type = byType.get(row.type)
      if (!type) return
      // Nur gesetzte Werte und Pflichtfelder ansehen, nicht je Eintrag alle Felder des Typs.
      for (const id of type.required) if (!row.values[id]) return
      const found: string[] = []
      for (const [key, value] of Object.entries(row.values)) {
        const f = type.fields.get(key)
        if (!f || checkValue(f, value, hasEntry)) return
        if (f.kind === 'reference') found.push(value)
      }
      return found
    }
  }
}

const nameKey = (title: string) => title.trim().toLowerCase()

/** Je Titel genügt eine Kennung oder `null` für mehrere: Zeilen mit derselben Kennung stören einander nicht. */
function uniqueNames(rows: { id: string; title: string }[]) {
  const owners = new Map<string, string | null>()
  for (const { id, title } of rows) {
    const key = nameKey(title)
    const owner = owners.get(key)
    owners.set(key, owner === undefined || owner === id ? id : null)
  }
  return ({ id, title }: { id: string; title: string }) => {
    const key = nameKey(title)
    return !!key && owners.get(key) === id
  }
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
  const key = nameKey(row.title)
  if (!key) return 'required'
  if (rows.some((item) => item.id !== row.id && nameKey(item.title) === key)) return 'duplicate'
}

function validTarget({ kind, target }: ObjectField, hasType: (id: string) => boolean) {
  return kind === 'reference' ? hasType(target) : !target
}

export function fieldIssue(types: ObjectType[], fields: ObjectField[], item: ObjectField) {
  if (!validTarget(item, (id) => types.some((t) => t.id === id))) return 'reference'
  return nameIssue(fields, item)
}

export function valueIssue(entries: ObjectEntry[], f: ObjectField, value = '') {
  return checkValue(f, value, (type, id) => entries.some((e) => e.type === type && e.id === id))
}

function checkValue(f: ObjectField, value: string, hasEntry: (type: string, id: string) => boolean) {
  if (!value.trim()) return f.required ? 'required' : undefined
  if (f.kind === 'reference' && !hasEntry(f.target, value)) return 'reference'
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
