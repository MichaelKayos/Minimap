import * as v from 'valibot'
import { readMarkingDraft } from './marking-draft'
import { readGroup, type RuleGroup } from './ecs-graph'
import {
  objectTypeSchema,
  objectEntrySchema,
  readObjects,
  objectCheck,
  type ObjectType,
  type ObjectEntry
} from './ecs-objects'
import {
  emptyModel,
  sourceBaselineSchema,
  markingCopySchema,
  productModelSchema,
  type ProductModel
} from './product-model'

// Die Hülle begrenzt das gesamte Dokument. Unbekannte oder nicht lesbare
// Einträge bleiben im Original erhalten und gelangen nicht ins Arbeitsmodell.
const address = v.pipe(v.string(), v.nonEmpty(), v.maxLength(128))
const slot = v.object({ id: address })
const format = v.strictObject({ format: v.literal(2), definitions: v.array(slot) })
const decoded = v.pipe(v.string(), v.parseJson())
const version = v.literal(1)
const definition = v.variant('kind', [
  v.strictObject({
    kind: v.literal('baseline'),
    id: v.literal('local:markingSources'),
    version,
    value: sourceBaselineSchema
  }),
  v.strictObject({ kind: v.literal('type'), id: address, version, value: objectTypeSchema }),
  v.strictObject({ kind: v.literal('entry'), id: address, version, value: objectEntrySchema }),
  v.strictObject({ kind: v.literal('idea'), id: v.literal('idea'), version, value: productModelSchema.entries.idea }),
  v.strictObject({ kind: v.literal('copy'), id: v.literal('local:assignTarget'), version, value: markingCopySchema }),
  v.strictObject({ kind: v.literal('decision'), id: v.literal('local:decisionDraft'), version, value: v.unknown() }),
  v.strictObject({ kind: v.literal('group'), id: address, version, value: v.unknown() })
])
type Group = { kind: 'group'; id: string; version: 1; value: RuleGroup }
type Draft = {
  kind: 'decision'
  id: 'local:decisionDraft'
  version: 1
  value: NonNullable<ReturnType<typeof readMarkingDraft>>
}
type Known = Exclude<v.InferOutput<typeof definition>, { kind: 'group' | 'decision' }> | Group | Draft
type Revision = { model: ProductModel; byId: ReadonlyMap<string, Known>; retained: Map<number, unknown> }

function known(raw: unknown): Known | undefined {
  const read = v.safeParse(definition, raw)
  if (!read.success) return
  const row = read.output
  switch (row.kind) {
    case 'entry':
    case 'type':
      return row.id === row.value.id ? row : undefined
    case 'decision': {
      const value = readMarkingDraft(JSON.stringify(row.value))
      if (value) return { ...row, value }
      return
    }
    case 'group': {
      const value = readGroup(JSON.stringify(row.value))
      if (value && row.id.startsWith('group:')) return { ...row, value }
      return
    }
    case 'baseline':
    case 'idea':
    case 'copy':
      return row
  }
}

// Identische Feldkennungen verschiedener Arten und doppelte Feld-IDs innerhalb
// einer Art betreffen die Eigentümer. Die übrigen Definitionen bleiben lesbar.
function conflictingOwners(types: ObjectType[], entries: ObjectEntry[]) {
  const owners = new Map<string, string>()
  const blocked = new Set<string>()
  function claim(key: string, owner: string) {
    const first = owners.get(key)
    if (first) {
      blocked.add(first)
      blocked.add(owner)
    } else owners.set(key, owner)
  }
  for (const type of types) {
    claim(type.id, type.id)
    for (const field of type.fields) claim(field.id, type.id)
  }
  for (const entry of entries) claim(entry.id, entry.id)
  return blocked
}

// Sammelt je Kennung die Zeilen, die auf sie verweisen: Typen über die Ziele
// ihrer Felder, Einträge über ihren Typ und ihre Werte. Dazu die ungültigen Zeilen.
function readLinks(types: ObjectType[], entries: ObjectEntry[]) {
  const followers = new Map<string, string[]>()
  const invalid: string[] = []
  function link(id: string, targets: string[]) {
    for (const on of targets) {
      const list = followers.get(on) ?? []
      list.push(id)
      followers.set(on, list)
    }
  }
  const check = objectCheck(types, entries)
  for (const row of types) {
    if (!check.type(row)) invalid.push(row.id)
    link(
      row.id,
      row.fields.map((field) => field.target).filter((target) => target !== '')
    )
  }
  for (const row of entries) {
    const links = check.links(row)
    if (links) link(row.id, [row.type, ...links])
    else invalid.push(row.id)
  }
  return { followers, invalid }
}

// Nur transitiv abhängige Zeilen ausblenden. Die Rückkanten werden einmal
// verfolgt, auch bei zyklischen Verweisen und langen Ketten.
function blockedIds(types: ObjectType[], entries: ObjectEntry[]) {
  const { followers, invalid } = readLinks(types, entries)
  const blocked = conflictingOwners(types, entries)
  for (const id of invalid) blocked.add(id)
  for (const id of blocked) for (const follower of followers.get(id) ?? []) blocked.add(follower)
  return blocked
}

function collect(rows: unknown[]) {
  const retained = new Map<number, unknown>()
  const byId = new Map<string, Known>()
  const positions = new Map<string, number>()
  for (const [i, raw] of rows.entries()) {
    const key = v.safeParse(slot, raw)
    if (!key.success || positions.has(key.output.id)) return
    positions.set(key.output.id, i)
    const row = known(raw)
    if (row) byId.set(row.id, row)
    else retained.set(i, raw)
  }
  return { retained, byId, positions }
}

function project(rows: unknown[]) {
  const parsed = collect(rows)
  if (!parsed) return
  const { retained, byId, positions } = parsed
  const { model, types, entries } = viewOf(byId)
  const blocked = blockedIds(types, entries)
  for (const id of blocked) {
    const pos = positions.get(id)
    if (pos !== undefined) retained.set(pos, rows[pos])
    byId.delete(id)
  }
  const visible = (item: { id: string }) => !blocked.has(item.id)
  const objects = { types: types.filter(visible), entries: entries.filter(visible) }
  if (objects.types.length) model.objects = JSON.stringify(objects)
  if (!readObjects(model.objects) || !v.is(productModelSchema, model)) return
  return { model, byId, retained }
}

function viewOf(byId: ReadonlyMap<string, Known>) {
  const model = emptyModel()
  const types: ObjectType[] = []
  const entries: ObjectEntry[] = []
  for (const row of byId.values()) {
    switch (row.kind) {
      case 'type':
        types.push(row.value)
        break
      case 'entry':
        entries.push(row.value)
        break
      case 'idea':
        model.idea = row.value
        break
      case 'baseline':
        model.sourceBaseline = row.value
        break
      case 'copy':
        model.copy = row.value
        break
      case 'decision':
        model.decisionDraft = JSON.stringify(row.value)
        break
      case 'group':
        ;(model.groupIds ??= []).push(row.id)
        model.groups.push(JSON.stringify(row.value))
        break
    }
  }
  return { model, types, entries }
}

// Alte Clients übergeben die Gruppen ohne ID. Gleiche Gruppen in ihrer
// bisherigen Reihenfolge binden, dann Änderungen am gleichen Platz erkennen.
function previousIds(groups: RuleGroup[], previous?: Revision) {
  const old = [...(previous?.byId.values() ?? [])].filter((row): row is Group => row.kind === 'group')
  const used = new Set<string>()
  const slots = new Map<string, string[]>()
  for (const row of old) {
    const key = JSON.stringify(row.value)
    const addresses = slots.get(key) ?? []
    addresses.push(row.id)
    slots.set(key, addresses)
  }
  const ids = groups.map((group) => {
    const found = slots.get(JSON.stringify(group))?.shift()
    if (found) used.add(found)
    return found
  })
  return ids.map((id, i) => {
    const prior = old[i]?.id
    if (id || !prior || used.has(prior)) return id
    return prior
  })
}

function convert(model: ProductModel, revision: number, previous?: Revision) {
  const objects = readObjects(model.objects)
  if (!objects) return
  const groups: RuleGroup[] = []
  for (const text of model.groups) {
    const group = readGroup(text)
    if (!group) return
    groups.push(group)
  }
  const ids = model.groupIds ? [...model.groupIds] : previousIds(groups, previous)
  // Ab Format 2 sind auch zwei inhaltlich identische Gruppen einzeln
  // adressierbar. Der Client kann keine fremde ID als bestehende ausgeben.
  for (const [index, id] of (model.groupIds ?? []).entries()) {
    if (index >= groups.length || previous?.byId.get(id)?.kind !== 'group') return
  }
  const rows: Known[] = [
    { kind: 'idea', id: 'idea', version: 1, value: model.idea },
    ...objects.types.map((value) => ({ kind: 'type' as const, id: value.id, version: 1 as const, value })),
    ...objects.entries.map((value) => ({ kind: 'entry' as const, id: value.id, version: 1 as const, value })),
    ...groups.map((value, i) => ({
      kind: 'group' as const,
      id: ids[i] ?? 'group:' + revision + ':' + i,
      version: 1 as const,
      value
    }))
  ]
  if (model.decisionDraft !== undefined) {
    const value = readMarkingDraft(model.decisionDraft)
    if (!value) return
    rows.push({ kind: 'decision', id: 'local:decisionDraft', version: 1, value })
  }
  if (model.sourceBaseline)
    rows.push({ kind: 'baseline', id: 'local:markingSources', version: 1, value: model.sourceBaseline })
  if (model.copy) rows.push({ kind: 'copy', id: 'local:assignTarget', version: 1, value: model.copy })
  return rows
}

const legacyRows = v.strictObject({ types: v.array(slot), entries: v.array(slot) })

// Fremde Felder bleiben als ganze Definition gesperrt. v.is erhält deren
// unbekannte Schlüssel im ursprünglichen Inhalt.
function readLegacyRows(text: string) {
  const read = v.safeParse(decoded, text)
  return read.success && v.is(legacyRows, read.output) ? read.output : undefined
}

function readLegacy(model: ProductModel) {
  const base = convert({ ...model, objects: '', groups: [] }, 1)
  if (!base) return
  const rows: unknown[] = [...base]
  const objects = readObjects(model.objects)
  const data = objects ?? readLegacyRows(model.objects)
  if (!data) return
  for (const value of data.types) rows.push({ kind: 'type', id: value.id, version: 1, value })
  for (const value of data.entries) rows.push({ kind: 'entry', id: value.id, version: 1, value })
  for (const [i, raw] of model.groups.entries()) {
    const group = readGroup(raw)
    rows.push({ kind: 'group', id: 'group:1:' + i, version: 1, value: group ?? raw })
  }
  const result = project(rows)
  if (!result) return
  delete result.model.groupIds
  if (objects) result.model.objects = model.objects
  result.model.groups = model.groups.filter((text) => readGroup(text))
  return result
}

export function readProductRevision(document: unknown): Revision | undefined {
  const raw = v.safeParse(decoded, document)
  if (!raw.success) return
  const legacy = v.safeParse(productModelSchema, raw.output)
  if (legacy.success) return readLegacy(legacy.output)
  if (!v.is(format, raw.output)) return
  return project(raw.output.definitions)
}

export function encodeProductRevision(model: ProductModel, revision: number, previous?: Revision) {
  const knownRows = convert(model, revision, previous)
  if (!knownRows) return
  // Eine unbekannte Fassung der Idee darf eine Änderung an einem anderen
  // Eintrag nicht verhindern. Ein expliziter Ersatz derselben ID bleibt gesperrt.
  const unknownIdea = previous && [...previous.retained.values()].some((raw) => v.is(slot, raw) && raw.id === 'idea')
  const definitions: unknown[] =
    unknownIdea && !model.idea ? knownRows.filter((row) => row.kind !== 'idea') : [...knownRows]
  for (const [i, raw] of [...(previous?.retained ?? [])].sort(([a], [b]) => a - b)) {
    definitions.splice(i, 0, raw)
  }
  const result = project(definitions)
  if (!result || result.retained.size !== (previous?.retained.size ?? 0)) return
  return JSON.stringify({ format: 2, definitions })
}
