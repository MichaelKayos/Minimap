/** Prüft die Grenzen zwischen Messwert, Planwert und fehlender Evidenz. */
import { test } from 'vitest'
import assert from 'node:assert/strict'
import { e2ePlan, maintenance } from '../../scripts/type-model/facts.mjs'

test('Zeit null ist gemessen, unbekannte Zeiten bleiben im Plan sichtbar', () => {
  const plan = e2ePlan(['a', 'b', 'c'], { a: 0, b: 10, alt: 123 })
  assert.equal(plan.measured, 2)
  assert.deepEqual(plan.missing, ['c'])
  assert.equal(plan.groups.length, 3)
  assert.deepEqual(e2ePlan(['a'], {}).groups, [])
})
test('Geschätzte Abdeckung löst keine zusätzliche Komplexitätsüberschreitung aus', () => {
  const report = maintenance({
    kind: 'health',
    summary: { max_cognitive_threshold: 15, max_cyclomatic_threshold: 20 },
    hotspots: [{ path: 'src/a.ts' }, { path: 'tests/a.test.ts' }],
    findings: [
      { cognitive: 15, cyclomatic: 20, coverage_source: 'estimated', exceeded: 'crap' },
      { cognitive: 16, cyclomatic: 1, exceeded: 'cognitive_crap' }
    ],
    change_coupling: {
      pairs: [
        { path_a: 'src/a.ts', path_b: 'src/b.ts' },
        { path_a: 'src/a.ts', path_b: 'src/shared/i18n/de/a.ts' }
      ]
    }
  })
  assert.equal(report.estimated, 1)
  assert.equal(report.complex.length, 1)
  assert.equal(report.files.length, 1)
  assert.equal(report.pairs.length, 1)
  assert.equal(maintenance(null), null)
})
