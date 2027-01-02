/** Prüft die Rangbildung und die Bezugsgrößen der Zustellungsmessung. */
import assert from 'node:assert/strict'
import { test } from 'vitest'
import { priorities } from '../../scripts/type-model/priorities.mjs'
import { operations } from '../../scripts/type-model/operations.mjs'
import { analyze } from '../../scripts/type-model/analysis.mjs'

test('Zieltypen und Ordner zählen einmal, verschiedene Typen werden nicht addiert', () => {
  const path = 'src/a.ts'
  const types = Array.from({ length: 12 }, (_, id) => ({
    id,
    name: 'A' + id,
    path: id < 2 ? path : 'src/' + id + '/a.ts',
    line: id + 1,
    links: [],
    members: []
  }))
  types[0].links = types.slice(2).map((t) => ({ to: t.id, label: 'x' }))
  types[1].members = Array(20).fill('b')
  function rank(commits) {
    return priorities(
      [
        { path, commits },
        { path: 'src/3/a.ts', commits: 50 }
      ],
      types,
      analyze(types)
    ).items
  }
  assert.equal(rank(30).length, 1)
  assert.equal(rank(30)[0].tier, 'P2')
  assert.equal(rank(29)[0].score, 2)
  assert.equal(rank(9)[0].score, 1)
  assert.deepEqual(rank(10)[0].checks[0].findings, ['outgoing', 'folders'])
  types[0].members = Array(20).fill('x')
  assert.equal(rank(30)[0].tier, 'P1')
  assert.equal(rank(30)[0].score, 4)
})
test('Zustellungen werden ohne Inhaltsdaten und nur mit gültigen Zeitspannen verdichtet', () => {
  const deliveries = ['completed', 'failed', 'queued', 'completed', 'completed'].map((status, i) => ({
    status,
    id: 'secret' + i,
    attempt: [2, 1, 0, 1, 1][i],
    text: 'secret',
    updatedAt: [50, 60, 10, 5, 80][i],
    startedAt: 10
  }))
  const data = operations({ revision: 2, deliveries })
  assert.equal(data.timed, 2)
  assert.equal(data.median, 40)
  assert.equal(data.p95, 70)
  assert.equal(data.retried, 1)
  assert.equal(data.started, 4)
  assert.ok(!JSON.stringify(data).includes('secret'))
  assert.throws(() => operations({ revision: 1, deliveries: [...deliveries, deliveries[0]] }))
  assert.throws(() => operations({ revision: 1, deliveries: [{ ...deliveries[0], status: 'unknown' }] }))
  assert.equal(operations({ revision: 0, deliveries: [] }).p95, null)
})

test('Bei gleichem Risiko und gleicher Änderungshäufigkeit entscheidet der Pfad', () => {
  const types = ['b', 'a', 'c'].map((name, id) => ({
    id,
    name,
    path: 'src/' + name + '.ts',
    members: Array(20).fill('x'),
    links: []
  }))
  const files = types.map(({ path }) => ({ path, commits: 12 }))
  const ordered = priorities(files, types, analyze(types))
  assert.deepEqual(
    ordered.items.map((i) => i.path),
    ['src/a.ts', 'src/b.ts', 'src/c.ts']
  )
})
