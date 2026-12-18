// Teile der ersten Stufe in der CI: `run.mjs --shard=<i>/<n>` teilt nach tests/e2e/timings.json (infrastructure/21).
import { describe, expect, it } from 'vitest'
import { timedShard } from '../../../scripts/lib/e2e-plan.mjs'

const specs = ['a.e2e.mjs', 'b.e2e.mjs', 'c.e2e.mjs', 'd.e2e.mjs', 'e.e2e.mjs']
const timings = { 'a.e2e.mjs': 10, 'b.e2e.mjs': 10, 'c.e2e.mjs': 30, 'd.e2e.mjs': 5, 'e.e2e.mjs': 5 }

describe('timedShard', () => {
  it('gibt dem i-ten Teil das i-te Stück der Teilung nach Zeit', () => {
    expect([1, 2, 3].map((index) => timedShard(specs, timings, index, 3))).toEqual([
      ['a.e2e.mjs', 'b.e2e.mjs'],
      ['c.e2e.mjs'],
      ['d.e2e.mjs', 'e.e2e.mjs']
    ])
  })

  it('verteilt jede Datei genau einmal, auch ohne Messung für neue Dateien', () => {
    const all = [...specs, 'neu.e2e.mjs']
    const parts = [1, 2, 3].map((index) => timedShard(all, timings, index, 3) ?? [])
    expect(parts.flat().sort()).toEqual([...all].sort())
  })

  it('schätzt eine Datei ohne Messung mit dem Median der gemessenen', () => {
    const measured = { 'a.e2e.mjs': 10, 'b.e2e.mjs': 20, 'c.e2e.mjs': 90 }
    const all = ['a.e2e.mjs', 'b.e2e.mjs', 'c.e2e.mjs', 'neu.e2e.mjs']
    expect(timedShard(all, measured, 2, 2)).toEqual(['c.e2e.mjs', 'neu.e2e.mjs'])
  })

  it('gibt ohne Messung nichts, dann teilt Playwright nach Fällen', () => {
    expect(timedShard(specs, {}, 1, 3)).toBeUndefined()
  })

  it('lässt einen überzähligen Teil leer, wenn es weniger Dateien als Teile gibt', () => {
    expect(timedShard(['a.e2e.mjs', 'b.e2e.mjs'], timings, 3, 3)).toEqual([])
  })
})
