// Gemeinsame Definition für die Agentenbeispiele und die lokale Vorschau.
const starterDefinition = {
  id: 'release.check',
  version: 1,
  title: 'Release-Check',
  fields: [
    {
      id: 'decision',
      label: 'Wie sollen wir fortfahren?',
      kind: 'choice',
      options: [
        { id: 'pilot', label: 'Pilotgruppe erweitern' },
        { id: 'hold', label: 'Noch warten' }
      ]
    },
    { id: 'reason', label: 'Wichtigster Grund', kind: 'text' },
    { id: 'todo', label: 'Nächste Schritte', kind: 'notes', optional: true }
  ]
}
const fieldTypes = {
  text: 'Kurztext',
  notes: 'Mehrzeiliger Text',
  choice: 'Einzelauswahl',
  many: 'Mehrfachauswahl',
  number: 'Zahl'
}
const definitionKey = (def) => 'own.' + def.id + '.v' + def.version
function validateDefinition(def) {
  const fail = (msg) => {
    throw new Error(msg)
  }
  const name = (v) => typeof v === 'string' && v.trim().length > 0 && v.length <= 120
  const id = (v) =>
    typeof v === 'string' && /^[a-z][a-z0-9._-]{0,47}$/.test(v) && !['constructor', 'prototype'].includes(v)
  const valid = (o, keys) =>
    o && typeof o === 'object' && !Array.isArray(o) && Object.keys(o).every((k) => keys.includes(k))
  if (
    !valid(def, ['id', 'version', 'title', 'fields']) ||
    !id(def.id) ||
    !name(def.title) ||
    !Number.isSafeInteger(def.version) ||
    def.version < 1
  )
    fail('ID, positive ganze Version und Titel prüfen. Nur die Felder der Definition sind erlaubt.')
  function group(rows, min, what) {
    if (!Array.isArray(rows) || rows.length < min || rows.length > 20)
      fail(what + ' benötigt ' + min + ' bis 20 Einträge.')
    const ids = new Set()
    for (const row of rows) {
      if (!id(row?.id) || ids.has(row.id) || !name(row.label))
        fail(what + ' · eindeutige IDs und lesbare Beschriftungen erforderlich.')
      ids.add(row.id)
    }
  }
  group(def.fields, 1, 'Komponente')
  for (const f of def.fields) {
    if (
      !valid(f, ['id', 'label', 'kind', 'options', 'optional']) ||
      !Object.hasOwn(fieldTypes, f.kind) ||
      typeof f.kind !== 'string' ||
      ('optional' in f && typeof f.optional !== 'boolean')
    )
      fail(f.id + ' · Feldtyp oder Eigenschaft ungültig.')
    if (['choice', 'many'].includes(f.kind)) {
      group(f.options, 2, f.label)
      if (f.options.some((o) => !valid(o, ['id', 'label']))) fail('Eine Option braucht nur ID und Beschriftung.')
    } else if ('options' in f) fail('Nur Auswahlfelder haben Optionen.')
  }
  return def
}
function componentAnswer(def, d) {
  const payload = {},
    summary = {}
  for (const f of def.fields) {
    const key = 'part_' + f.id
    let value =
      f.kind === 'many' ? f.options.filter((o) => d[key + '::' + o.id]).map((o) => o.id) : String(d[key] ?? '').trim()
    const field = f.kind === 'many' ? key + '::' + f.options[0].id : key
    if (!value.length) {
      if (f.optional) continue
      return { error: 'Bitte ausfüllen · ' + f.label, field }
    }
    if (f.kind === 'number') {
      if (!Number.isFinite(Number(value))) return { error: 'Gib eine Zahl ein.', field }
      value = Number(value)
    }
    const lookup = (v) => f.options.find((o) => o.id === v)?.label
    if (f.kind === 'choice' && !lookup(value)) return { error: 'Unbekannte Auswahl', field }
    payload[f.id] = value
    summary[f.label + ' · ' + f.id] =
      f.kind === 'choice' ? lookup(value) : f.kind === 'many' ? value.map(lookup).join(', ') : value
  }
  return { payload: { componentId: def.id, version: def.version, values: payload }, summary }
}
function registerDefinition(existing, raw) {
  const def = validateDefinition(raw)
  const old = existing.find((item) => definitionKey(item) === definitionKey(def))
  if (old) {
    const canonical = (value) =>
      JSON.stringify(value, (_, v) =>
        v && typeof v === 'object' && !Array.isArray(v)
          ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b)))
          : v
      )
    if (canonical(old) !== canonical(def))
      throw new Error('Diese Version existiert bereits. Erhöhe die Version oder ändere die ID.')
    return old
  }
  return def
}
if (typeof document === 'undefined')
  globalThis.componentKit = {
    starterDefinition,
    validateDefinition,
    componentAnswer,
    definitionKey,
    registerDefinition
  }

if (typeof document === 'undefined') globalThis.starterDefinition = starterDefinition
