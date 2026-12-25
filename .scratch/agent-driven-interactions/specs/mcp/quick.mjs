// Ausführbarer Vertragsentwurf. Keine Netzwerkverbindung und keine Session erforderlich.
import assert from 'node:assert/strict'
import '../../prototype/auswahlseiten/c4-model.js'
import '../../prototype/auswahlseiten/component-kit.js'
import '../../prototype/auswahlseiten/engineering.js'
import '../../prototype/auswahlseiten/quick.js'
const { quickRequest, exampleRequests } = globalThis.minimapExamples
const types = Object.keys(exampleRequests)
const text = { type: 'string', minLength: 1, maxLength: 2000, pattern: '\\S' }
const id = { type: 'string', pattern: '^[a-zA-Z0-9][a-zA-Z0-9_.-]{0,63}$' }
const integer = (minimum, maximum) => ({ type: 'integer', minimum, maximum })
const object = (properties, optional = []) => ({
  type: 'object',
  properties,
  required: Object.keys(properties).filter((k) => !optional.includes(k)),
  additionalProperties: false
})
const list = (items, minItems = 1) => ({ type: 'array', items, minItems, maxItems: 50 })
const named = { id, label: text }
const options = list(object(named), 2)
const steps = { id, question: text, options }
const score = integer(0, 5)
const partId = { type: 'string', pattern: '^[a-z][a-z0-9._-]{0,47}$', not: { enum: ['constructor', 'prototype'] } }
const partName = { ...text, maxLength: 120 }
const partLabel = { id: partId, label: partName }
const field = {
  oneOf: [
    object({ ...partLabel, kind: { enum: ['text', 'number', 'notes'] }, optional: { type: 'boolean' } }, ['optional']),
    object(
      {
        ...partLabel,
        kind: { enum: ['choice', 'many'] },
        options: { ...list(object(partLabel), 2), maxItems: 20 },
        optional: { type: 'boolean' }
      },
      ['optional']
    )
  ]
}
const columnName = { type: 'string', pattern: '^[a-z][a-z0-9_]{0,62}$' }
const column = object(
  {
    name: columnName,
    type: { ...text, maxLength: 63 },
    primaryKey: { type: 'boolean' },
    references: object({ tableId: id, column: columnName })
  },
  ['primaryKey', 'references']
)
const definition = object({
  id: partId,
  version: integer(1, Number.MAX_SAFE_INTEGER),
  title: partName,
  fields: { ...list(field), maxItems: 20 }
})
const fields = {
  adr: { subject: text, options: list(object({ ...named, cost: text }), 2) },
  api: {
    endpoint: text,
    changes: list(object({ id, before: text, after: text, clients: { ...list(text), minItems: 0 } }))
  },
  database: {
    tables: list(object({ ...named, columns: list(column) }, ['columns']), 2),
    targetTableId: id,
    rows: integer(0, Number.MAX_SAFE_INTEGER)
  },
  failure: { service: text, attemptMs: integer(1, 60000), recoveryMs: integer(0, 600000) },
  access: { roles: list(object(named)), resources: list(object(named)) },
  impact: { nodes: list(object({ ...named, uses: { ...list(id), minItems: 0, uniqueItems: true } })) },
  component: { componentId: partId, version: integer(1, Number.MAX_SAFE_INTEGER), inputs: object({ subject: text }) },
  style: {
    subject: text,
    directions: list(object({ ...named, layout: text, palette: text, typeface: text, density: text }), 2)
  },
  architecture: {
    title: text,
    revision: id,
    elements: list(
      object(
        {
          ...named,
          kind: { enum: ['person', 'system', 'container', 'component', 'code', 'node', 'infra', 'instance'] },
          description: text,
          technology: text,
          parent: id,
          source: text,
          ref: id
        },
        ['technology', 'parent', 'source', 'ref']
      )
    ),
    relations: { type: 'array', items: object({ id, from: id, to: id, label: text, protocol: text }), maxItems: 100 },
    views: list(
      object(
        {
          id,
          kind: { enum: ['context', 'container', 'component', 'code', 'landscape', 'dynamic', 'deployment'] },
          title: text,
          scope: id,
          environment: text,
          members: list(id),
          links: { type: 'array', items: id, maxItems: 100 }
        },
        ['scope', 'environment']
      )
    )
  },
  choice: { question: text, options },
  budget: { minutes: integer(1, 1440), tasks: list(object({ ...named, minutes: integer(1, 1440) })) },
  scope: { subject: text },
  sources: { options: list(object({ ...named, detail: text }, ['detail'])) },
  matrix: {
    criteria: list(object({ ...named, weight: score })),
    variants: list(object({ ...named, scores: list(score) }), 2)
  },
  batch: { items: list(object(named)) },
  bug: { subject: text, platforms: list(object(named)) },
  handoff: { subject: text },
  grilling: {
    steps: list(object({ ...steps, when: object({ step: id, equals: id }) }, ['when'])),
    // Ticket 16, 38: Ziel einer Übernahme nach Änderungsvorschau; kein Schreibrecht für den Agenten.
    document: object(
      {
        kind: { enum: ['spec', 'ticket', 'adr', 'config', 'decision_log'] },
        path: { type: 'string', maxLength: 500, pattern: '^(?!/)(?!(?:.*/)?\\.\\.(?:/|$))[^\\\\:]+$' },
        pointer: { type: 'string', maxLength: 400, pattern: '^(?:/[A-Za-z0-9_.-]+)+$' }
      },
      ['kind', 'pointer']
    )
  },
  quiz: {
    title: text,
    items: list(object({ ...steps, correct: { ...list(id), uniqueItems: true }, explanation: text }))
  },
  report: {
    title: text,
    revision: id,
    findings: list({
      ...object({ id, text, source: text, unverified: { const: true } }, ['source', 'unverified']),
      oneOf: [{ required: ['source'] }, { required: ['unverified'] }]
    })
  }
}
const common = { requestKey: id, waitMs: integer(0, 30000) }
// Optionale Felder auf oberster Ebene des Inhalts; das Beispiel zeigt sie trotzdem alle.
const optionalFields = { database: ['targetTableId'], grilling: ['document'] }
const input = (type) =>
  object({ ...common, content: object({ type: { const: type }, ...fields[type] }, optionalFields[type]) }, ['waitMs'])
const output = object(
  {
    interactionId: id,
    version: integer(1, 2147483647),
    revision: integer(1, 2147483647),
    state: { enum: ['pending', 'answered', 'published', 'declined', 'expired', 'closed', 'cancelled'] },
    cursor: integer(0, 2147483647),
    event: { type: 'object' }
  },
  ['event', 'revision']
)
const catalog = {
  adr: 'Record an architecture choice, rationale and consequences.',
  api: 'Compare contract changes for clients.',
  database: 'Preview a migration without executing SQL.',
  failure: 'Explore retry timing with synthetic data.',
  access: 'Propose permissions without granting them.',
  impact: 'Trace dependencies and select a test scope.',
  component: 'Use a validated component by immutable ID and version.',
  style: 'Compare named design directions against the same content and return the chosen tokens.',
  architecture: 'Explore one C4 model through scoped views with source references.',
  choice: 'Choose one option. Pass question and options [{id,label}].',
  budget: 'Order tasks within a time budget.',
  scope: 'Agree on scope, exclusions and acceptance.',
  sources: 'Pick source IDs. Grants no file access.',
  matrix: 'Compare options using adjustable weights.',
  batch: 'Accept, defer or reject each suggestion.',
  bug: 'Collect steps, expected and actual behavior.',
  handoff: 'Prepare a handoff without sending it.',
  grilling: 'Ask linked questions in a single flow.',
  quiz: 'Practice locally. Never assume users shared results.',
  report: 'Publish findings with evidence or explicit gaps.'
}
const tools = [
  {
    name: 'interactions_create',
    description:
      'Ask in the current Minimap session. For a choice send requestKey and content {type:"choice",question,options:[{id,label},…]}. Reuse the key on retry. For other types interactions_docs("quick/<type>"). pending means wait, never ask twice.',
    inputSchema: object(
      {
        ...common,
        content: {
          type: 'object',
          required: ['type'],
          properties: { type: { enum: types } },
          additionalProperties: true
        }
      },
      ['waitMs']
    ),
    outputSchema: output
  },
  {
    name: 'interactions_wait',
    description: 'Resume the same interaction with its last acknowledged cursor. Timing out does not answer it.',
    inputSchema: object({ interactionId: id, afterSequence: integer(0, 2147483647), waitMs: common.waitMs }, [
      'waitMs'
    ]),
    outputSchema: output
  },
  {
    name: 'interactions_capabilities',
    description: 'List supported interaction types, limits and defaults for this session.',
    inputSchema: object({})
  },
  {
    name: 'interactions_docs',
    description: 'Get exactly one quick schema, a sample call and its response contract.',
    inputSchema: object({ path: { enum: types.map((t) => 'quick/' + t) } })
  },
  {
    name: 'interactions_define-component',
    description:
      'Validate a reusable form or save an immutable local version. No scripts, credentials or user responses. Use interactions_create with type component to instantiate.',
    inputSchema: object({ requestKey: id, action: { enum: ['validate', 'save'] }, definition }),
    outputSchema: object({
      componentId: partId,
      version: integer(1, Number.MAX_SAFE_INTEGER),
      state: { enum: ['valid', 'saved'] }
    })
  }
]
const resultKeys = {
  adr: 'optionId, reason, revisit',
  api: 'policy, changeIds, note',
  database: 'tableId, column, type, required, fill',
  failure: 'strategy, retries?, pauseMs?',
  access: 'grants[{roleId,resourceId,access}], reason',
  impact: 'rootId, testIds',
  component: 'componentId, version, values keyed by field ID',
  style: 'directionId, layout, palette, typeface, density, locked[], target, comment?',
  architecture: 'request only on explicit action: elementId, viewId, revision, text',
  choice: 'optionId',
  budget: 'minutes, taskIds[]',
  scope: 'include, exclude, acceptance',
  sources: 'sourceIds[]',
  matrix: 'variantId, weights[{id, weight}]',
  batch: 'decisions[{id, action}]',
  bug: 'platformId, steps, expected, actual',
  handoff: 'result, open, next, owner',
  grilling: 'answers[{stepId, optionId|text, comment?}]',
  quiz: 'quiz_result only after sharing',
  report: 'request only after explicit user action'
}
function example(type) {
  const args = quickRequest(type)
  return {
    intent: catalog[type],
    inputSchema: input(type),
    call: { jsonrpc: '2.0', id: 1, method: 'tools/call', params: { name: 'interactions_create', arguments: args } },
    payload: resultKeys[type]
  }
}
// database: bekannte Zieltabelle; je Tabelle eindeutige Spaltennamen, höchstens ein Primärschlüssel, Verweise auf eine
// genannte Tabelle und eine ihrer Spalten.
function validDatabase(c) {
  const byId = new Map(c.tables.map((t) => [t.id, t]))
  if (c.targetTableId !== undefined && !byId.has(c.targetTableId)) return false
  return c.tables.every((t) => {
    const cols = t.columns ?? []
    if (new Set(cols.map((k) => k.name)).size !== cols.length) return false
    if (cols.filter((k) => k.primaryKey).length > 1) return false
    return cols.every(
      (k) => !k.references || (byId.get(k.references.tableId)?.columns ?? []).some((x) => x.name === k.references.column)
    )
  })
}
// Fachregeln nach erfolgreicher Schema-Prüfung. Referenzen sind auf den lokalen Block beschränkt.
// Ticket 38: Art und Pfad passen zusammen, die Stelle nur bei einer Konfiguration; Claude-Code-Konfiguration, Git und
// node_modules sind gesperrt.
function validDocument({ kind = 'spec', path, pointer }) {
  const lower = path.toLowerCase()
  const parts = lower.split('/').map((p) => p.replace(/[. ]+$/, ''))
  const files = ['.mcp.json', 'claude.md', 'claude.local.md', 'agents.md', 'gemini.md']
  const folders = ['.claude', '.codex', '.gemini', '.git', 'node_modules']
  if (files.includes(parts.at(-1)) || parts.slice(0, -1).some((p) => folders.includes(p))) return false
  const fits = {
    spec: lower.endsWith('.md'),
    decision_log: lower.endsWith('.md'),
    ticket: /(?:^|\/)issues\/\d{2,}-[^/]+\.md$/.test(lower),
    adr: /(?:^|\/)adr\/[^/]+\.md$/.test(lower),
    config: lower.endsWith('.json')
  }[kind]
  return fits && (kind === 'config') === (pointer !== undefined)
}
function valid(c) {
  if (c.type === 'architecture') {
    try {
      return globalThis.validateC4(c)
    } catch {
      return false
    }
  }
  for (const rows of Object.values(c))
    if (Array.isArray(rows) && new Set(rows.map((r) => r.id)).size !== rows.length) return false
  if (c.type === 'database') return validDatabase(c)
  if (c.type === 'impact') return c.nodes.every((n) => n.uses.every((ref) => c.nodes.some((node) => node.id === ref)))
  if (c.type === 'matrix')
    return c.criteria.some((k) => k.weight > 0) && c.variants.every((v) => v.scores.length === c.criteria.length)
  if (c.type === 'grilling' && c.document && !validDocument(c.document)) return false
  if (c.type === 'grilling' || c.type === 'quiz') {
    const seen = new Map()
    for (const row of c.steps ?? c.items) {
      const ids = new Set(row.options.map((x) => x.id))
      if (ids.size !== row.options.length || row.correct?.some((k) => !ids.has(k))) return false
      if (row.when && !seen.get(row.when.step)?.has(row.when.equals)) return false
      seen.set(row.id, ids)
    }
  }
  return true
}
const key = process.argv[2] || 'list'
if (key === 'check') {
  assert.deepEqual(types, Object.keys(fields))
  const { starterDefinition, validateDefinition, componentAnswer } = globalThis.componentKit
  validateDefinition(starterDefinition)
  assert(componentAnswer(starterDefinition, {}).error)
  assert.deepEqual(componentAnswer(starterDefinition, { part_decision: 'hold', part_reason: 'Test' }).payload.values, {
    decision: 'hold',
    reason: 'Test'
  })
  assert.throws(() => validateDefinition({ ...starterDefinition, script: 'forbidden' }))
  assert.throws(() =>
    validateDefinition({ ...starterDefinition, fields: [...starterDefinition.fields, starterDefinition.fields[0]] })
  )
  for (const t of types) {
    assert(catalog[t] && resultKeys[t])
    const c = quickRequest(t).content
    assert(valid(c), t)
    assert.deepEqual(Object.keys(c).sort(), ['type', ...Object.keys(fields[t])].sort())
  }
  for (const [t, change] of [
    ['impact', (c) => c.nodes[0].uses.push('missing')],
    ['access', (c) => (c.roles[1].id = c.roles[0].id)],
    ['architecture', (c) => (c.elements[0].id = 'mini')],
    ['architecture', (c) => c.views[0].links.push('missing')],
    ['architecture', (c) => (c.views[1].scope = 'chat')],
    ['architecture', (c) => (c.elements.find((e) => e.id === 'runtime').parent = 'runtime')],
    ['style', (c) => (c.directions[1].id = c.directions[0].id)],
    ['matrix', (c) => c.variants[0].scores.pop()],
    ['quiz', (c) => (c.items[0].correct = ['missing'])],
    ['grilling', (c) => (c.steps[1].when.step = 'duration')],
    ['grilling', (c) => (c.document = { kind: 'config', path: '.mcp.json', pointer: '/mcpServers' })],
    ['grilling', (c) => (c.document = { kind: 'ticket', path: 'docs/notes.md' })],
    ['choice', (c) => (c.options[1].id = c.options[0].id)],
    ['database', (c) => (c.targetTableId = 'missing')],
    ['database', (c) => (c.tables[1].columns[1].references.tableId = 'missing')],
    ['database', (c) => (c.tables[1].columns[1].references.column = 'missing')],
    ['database', (c) => (c.tables[0].columns[1].name = 'id')],
    ['database', (c) => (c.tables[0].columns[1].primaryKey = true)]
  ]) {
    const c = structuredClone(quickRequest(t).content)
    change(c)
    assert(!valid(c))
  }
  console.log(types.length + ' Beispiele und 18 negative Fachfälle und Komponentenregeln geprüft.')
} else if (key === 'define')
  console.log(
    JSON.stringify(
      {
        name: 'interactions_define-component',
        arguments: { requestKey: 'release-check-1', action: 'save', definition: globalThis.starterDefinition }
      },
      null,
      2
    )
  )
else if (key === 'list') console.log(JSON.stringify({ tools }, null, 2))
else if (key === 'index') console.log(JSON.stringify(catalog, null, 2))
else if (key === 'all' || types.includes(key))
  console.log(JSON.stringify(key === 'all' ? types.map(example) : example(key), null, 2))
else {
  console.error('Verfügbar: list, index, all, check, define, ' + types.join(', '))
  process.exitCode = 1
}
