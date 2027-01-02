/** Prüft die Regeln unabhängig vom wechselnden Stand des Projekts. */
import assert from 'node:assert/strict'
import { test } from 'vitest'
import { analyze } from '../../scripts/type-model/analysis.mjs'

const model = (edges) =>
  edges.map((targets, id) => ({
    id,
    kind: 'Interface',
    path: 'src/group' + id + '/types.ts',
    members: [],
    links: targets.map((to) => ({ to }))
  }))

test('Mehrfachbezüge und Selbstbezüge verfälschen weder Reichweite noch Zyklen', () => {
  const types = model([[0, 1, 1, 2], [1], []])
  types[2].path = 'src/group0/b.ts'
  const result = analyze(types)
  assert.deepEqual(result[0].metrics, { incoming: 0, outgoing: 2, folders: 1, members: 0, cycle: 0 })
  assert.equal(result[1].metrics.incoming, 1)
  assert.deepEqual(
    result.flatMap((r) => r.findings),
    []
  )
})
test('Ein kürzester Rückweg belegt den Verbund, ohne Vorläufer und Nachfolger mitzuzählen', () => {
  const types = model([[1], [2, 3], [3], [1, 4], [5], [4]])
  const result = analyze(types)
  assert.deepEqual(
    result.map((r) => r.metrics.cycle),
    [0, 3, 3, 3, 2, 2]
  )
  assert.deepEqual(result[1].witness, [1, 3, 1])
  assert.notEqual(result[1].component, result[4].component)
  assert.deepEqual(result, analyze(types))
})
test('Grenzwerte gelten einschließlich, Enums sind von der Größenprüfung ausgenommen', () => {
  const types = model(
    Array.from({ length: 22 }, (_, i) => (i === 0 ? Array.from({ length: 10 }, (_, k) => k + 1) : i <= 20 ? [0] : []))
  )
  types[0].members = Array(20).fill('field')
  types[1].kind = 'Enum'
  types[1].members = types[0].members
  const result = analyze(types)
  assert.deepEqual(result[0].findings, ['cycle', 'outgoing', 'members', 'folders', 'incoming'])
  assert.deepEqual(result[1].findings, ['cycle'])
  types[0].links.pop()
  types[0].members = types[0].members.slice(1)
  types[20].links = []
  assert.deepEqual(analyze(types)[0].findings, ['cycle', 'folders'])
})
test('Fünf fremde Zielordner lösen die Breitenprüfung aus, vier nicht', () => {
  const types = model([[1, 2, 3, 4, 5], [], [], [], [], []])
  assert.deepEqual(analyze(types)[0].findings, ['folders'])
  types[5].path = types[4].path
  assert.deepEqual(analyze(types)[0].findings, [])
})
test('Lange lineare Ketten bleiben ohne Zyklushinweis', () => {
  const types = model(Array.from({ length: 15000 }, (_, i) => (i === 14999 ? [] : [i + 1])))
  assert.equal(
    analyze(types).some((r) => r.findings.length),
    false
  )
})
