// Prüft die gemeinsame Definition gegen den lokalen Baukasten. Keine Nutzerdateien oder Netzwerkzugriffe.
import assert from 'node:assert/strict'
import '../../prototype/auswahlseiten/component-kit.js'
const { validateDefinition, registerDefinition, componentAnswer, starterDefinition } = globalThis.componentKit
const example = structuredClone(starterDefinition)
const first = registerDefinition([], example)
const second = registerDefinition([first], { ...example, version: 2 })
assert.equal(registerDefinition([first], structuredClone(example)), first)
assert.throws(() => registerDefinition([first], { ...example, title: 'Überschreiben' }))
assert.equal(first.version, 1)
assert.equal(second.version, 2)
assert.equal(componentAnswer(second, {}).field, 'part_decision')
const fields = [
  {
    id: 'topics',
    kind: 'many',
    label: 'Themen',
    options: [
      { id: 'one', label: 'Eins' },
      { id: 'two', label: 'Zwei' }
    ]
  },
  { id: 'cost', kind: 'number', label: 'Kosten' },
  { id: 'notes', kind: 'notes', label: 'Anmerkung', optional: true }
]
const def = validateDefinition({ ...example, fields })
const draft = { 'part_topics::two': true, part_cost: '0', part_secret: 'Nicht übermitteln' }
assert.deepEqual(componentAnswer(def, draft).payload.values, { topics: ['two'], cost: 0 })
assert(componentAnswer(def, { ...draft, part_cost: 'kein Wert' }).error)
assert(componentAnswer(first, { part_decision: 'invalid', part_reason: 'x' }).error)
for (const invalid of [
  { ...example, id: 'constructor' },
  { ...example, fields: [...fields, fields[0]] },
  { ...example, fields: [{ ...fields[0], options: [fields[0].options[0], fields[0].options[0]] }] },
  { ...example, permissions: ['read'] },
  { ...example, fields: [{ ...fields[2], kind: 'script' }] },
  { ...example, fields: [{ ...fields[2], value: 'geheim' }] }
])
  assert.throws(() => validateDefinition(invalid))
console.log('Versionierung, Wiederholung, Validierung und erlaubte Antwortfelder geprüft.')
