/** Export und Import verwenden denselben Messpunkt. */
import assert from 'node:assert/strict'
import { test } from 'vitest'
import { mkdtempSync, writeFileSync, rmSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { deliveryMetrics } from '../../src/shared/agent-inbox/delivery-metrics.ts'
import { operations, loadMeasurements, mergeMeasurements } from '../../scripts/type-model/operations.mjs'

const first = '2026-12-01T10:00:00.000Z'
const last = '2026-12-02T10:00:00.000Z'
const raw = {
  revision: 8,
  journalAvailable: true,
  deliveries: [
    { id: 'secret', recipient: 'secret', status: 'completed', text: 'secret', attempt: 2, startedAt: 1, updatedAt: 101 }
  ]
}
test('Der Minimap-Messpunkt enthält keine Einzelwerte und kann wieder eingelesen werden', () => {
  const sample = deliveryMetrics(raw, first)
  assert.deepEqual(operations({ ...sample, text: 'secret' }), sample)
  assert.deepEqual(operations(raw, first), sample)
  assert.equal(JSON.stringify(sample).includes('secret'), false)
  assert.equal(deliveryMetrics({ ...raw, journalAvailable: false }, first), null)
  assert.throws(() => operations({ ...raw, journalAvailable: false }))
  assert.throws(() => operations({ ...sample, started: 2 }))
  assert.throws(() => operations({ ...sample, total: 9 }))
  assert.throws(() => operations({ ...sample, capturedAt: 'invalid' }))
})
test('Zeitfolge beachtet den Erfassungszeitpunkt, entfernt Kopien und erkennt Widersprüche', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'delivery-'))
  t.onTestFinished(() => rmSync(dir, { recursive: true, force: true }))
  const a = deliveryMetrics(raw, first),
    b = deliveryMetrics({ ...raw, revision: 1 }, last)
  for (const [name, value] of [
    ['Minimap-Delivery-a', a],
    ['Minimap-Delivery-b', b],
    ['Minimap-Delivery-copy', a],
    ['ignored', raw]
  ])
    writeFileSync(join(dir, name + '.json'), JSON.stringify(value))
  assert.deepEqual(loadMeasurements(dir), [b, a])
  assert.throws(() => mergeMeasurements([a, { ...a, revision: 23 }]))
})
