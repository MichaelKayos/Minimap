/** Prüft, dass Fachurteile nur für bekannte Paare und unveränderte Signaturen gelten. */
import { execFileSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { evaluatePairs } from '../../scripts/type-model/decisions.mjs'
const types = ['TreePress', 'KeyPress', 'Unknown'].map((name, id) => ({
  name,
  path: 'src/renderer/src/' + ['util/tree-keys', 'explorer/explorer-navigation', 'other'][id] + '.ts'
}))
const analysis = types.map((_, incoming) => ({ metrics: { incoming } }))
const common = [
  'key: string',
  ...['altKey', 'ctrlKey', 'metaKey', 'shiftKey', 'isComposing'].map((k) => k + ': boolean')
]
const edge = { left: 0, right: 1, score: 1, common, leftOnly: [], rightOnly: [] }
function rank(...pairs) {
  return evaluatePairs({ pairs }, types, analysis).pairs
}
test('Eine verbundene Familie überträgt keine Freigabe auf neue Paare', () => {
  const next = { ...edge, left: 1, right: 2 }
  const result = rank(next, edge)
  assert.deepEqual(
    result.map((p) => p.decision),
    ['merge', 'review']
  )
  assert.equal(result[0].group, result[1].group)
  assert.deepEqual(result, rank(edge, next))
  assert.deepEqual(result[0].incoming, [0, 1])
})
test('Geänderte Signaturen verlieren die Empfehlung auch bei vollständiger Gleichheit', () => {
  assert.equal(rank({ ...edge, common: [...common, 'repeat: boolean'] })[0].decision, 'review')
  assert.deepEqual(rank(), [])
})

test('Beratung vergleicht ungeordnete Paare und unterscheidet Änderungen, Zugänge und Abgänge', () => {
  const directory = mkdtempSync(join(tmpdir(), 'typberatung-'))
  try {
    const save = (file, pairs) => {
      const path = join(directory, file)
      writeFileSync(path, JSON.stringify({ types, report: { similarity: { policy: 1, pairs } } }))
      return path
    }
    const previous = save('alt.json', rank(edge, { ...edge, left: 0, right: 2 }))
    const current = save(
      'neu.json',
      rank({ ...edge, left: 1, right: 0, common: [...common, 'repeat: boolean'] }, { ...edge, left: 1, right: 2 })
    )
    const cli = fileURLToPath(new URL('../../scripts/type-model/advice.mjs', import.meta.url))
    const result = JSON.parse(
      execFileSync(process.execPath, [cli, '--file', current, '--compare', previous, '--json'], { encoding: 'utf8' })
    )
    assert.deepEqual(result.pairs.map((p) => p.change).sort(), ['geändert', 'neu'])
    assert.equal(result.removed.length, 1)
    assert.equal(result.summary.review, 2)
  } finally {
    rmSync(directory, { recursive: true, force: true })
  }
})
