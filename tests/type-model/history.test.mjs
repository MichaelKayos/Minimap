/** Prüft Archivierung und zeitliche Zuordnung ohne Zugriff auf Projektstände. */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { analyze, rules } from '../../scripts/type-model/analysis.mjs'
import { snapshot, history, archive } from '../../scripts/type-model/history.mjs'

function folder(t) {
  const dir = mkdtempSync(join(tmpdir(), 'inspector-'))
  t.onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
  return dir
}
function stand(names, day) {
  const types = names.map((name, id) => ({
    name,
    id,
    path: 'src/a.ts',
    line: id + day,
    kind: 'Interface',
    members: [],
    links: name === 'A' ? [{ to: names.indexOf('B'), label: 'b' }] : []
  }))
  return snapshot(types, { version: 1, rules, analysis: analyze(types) }, new Date(day * 86400000).toISOString())
}
test('UTC-Dateinamen bleiben eindeutig und überschreiben keine Daten', (t) => {
  const dir = folder(t)
  const data = stand(['A', 'B'], 1)
  const first = archive(dir, data)
  assert.match(first, /Typen-1970-01-02T00-00-00.000Z.json$/)
  assert.notEqual(first, archive(dir, data))
  assert.deepEqual(JSON.parse(readFileSync(first, 'utf8')), data)
})
test('Neue IDs und Zeilennummern gelten nicht als Typänderungen', (t) => {
  const dir = folder(t)
  archive(dir, stand(['A', 'B'], 1))
  const current = stand(['B', 'A'], 2)
  assert.deepEqual(history(dir, current).previous[0].changes, [])
})
test('Vergleich zeigt neue, entfernte und veränderte Typen in zeitlicher Folge', (t) => {
  const dir = folder(t)
  archive(dir, stand(['A', 'B', 'C'], 2))
  archive(dir, stand(['A', 'B'], 1))
  const current = stand(['A', 'B', 'D'], 3)
  current.types[0].members.push('b : B')
  current.report.analysis = analyze(current.types)
  const result = history(dir, current)
  assert.deepEqual(
    result.previous.map((p) => p.counts.types),
    [3, 2]
  )
  assert.deepEqual(result.previous[0].changes, [
    { id: 0, status: 'changed' },
    { id: 2, status: 'added' },
    { name: 'src/a.ts#C', status: 'removed' }
  ])
})
test('Defekte und inkompatible Stände verfälschen den Vergleich nicht', (t) => {
  const dir = folder(t)
  const old = stand(['A', 'B'], 1)
  old.report.version = 0
  archive(dir, old)
  writeFileSync(join(dir, 'Typen-defekt.json'), '{')
  const result = history(dir, stand(['A', 'B'], 2))
  assert.equal(result.skipped.length, 2)
  assert.deepEqual(result.previous, [])
})
