// Teile der ersten Stufe in der CI: `run.mjs --shard=<i>/<n>` teilt nach tests/e2e/timings.json (infrastructure/21).
import { describe, expect, it } from 'vitest'
import { SHIFT_LIMIT, timedShard, timingShift } from '../../../scripts/lib/e2e-plan.mjs'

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

describe('timingShift', () => {
  it('rechnet die bisherige und die neue Teilung mit den neuen Zeiten und nennt die größte Verschiebung eines Teils', () => {
    // Bisherige Teilung [a b] [c] [d e]; c wird schneller, e langsamer. In neuen Zeiten: 20, 10, 27; neu [a b] [c d] [e].
    const next = { ...timings, 'c.e2e.mjs': 10, 'e.e2e.mjs': 22 }
    const shift = timingShift(specs, timings, next, 3)
    expect(shift.before).toEqual([20, 10, 27])
    expect(shift.after).toEqual([20, 15, 22])
    expect(shift.shift).toBeCloseTo(0.5)
    expect(shift.shift).toBeGreaterThan(SHIFT_LIMIT)
  })

  it('verschiebt nichts, wenn sich nur der Maßstab ändert', () => {
    const slower = Object.fromEntries(Object.entries(timings).map(([name, seconds]) => [name, seconds * 4]))
    expect(timingShift(specs, timings, slower, 3).shift).toBe(0)
  })

  it('zählt eine neue Datei, die bisher mit dem Median geschätzt war, mit ihrer gemessenen Zeit', () => {
    const all = [...specs, 'f.e2e.mjs']
    const shift = timingShift(all, timings, { ...timings, 'f.e2e.mjs': 40 }, 3)
    expect(shift.shift).toBeGreaterThan(SHIFT_LIMIT)
  })

  it('verschiebt nichts ohne Messung, schlägt aber die ersten Zeiten vor', () => {
    expect(timingShift(specs, {}, {}, 3)).toEqual({ before: [], after: [], shift: 0 })
    expect(timingShift(specs, {}, timings, 3).shift).toBe(1)
  })
})
