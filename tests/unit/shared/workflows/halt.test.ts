/** Der Halt eines Laufs, gelesen aus seinen Prüfpunkten (workflows/84). */
import { describe, expect, it } from 'vitest'
import { haltedAt, haltedFor, haltEndedAt, haltOf, type RunHalt } from '@src/shared/workflows/halt'

const halt: RunHalt = { reason: 'fastlane', phase: 'halted', sessions: [] }
const point = (at: number, status: string, own?: RunHalt) => ({ at, state: { status }, ...(own && { halt: own }) })
const run = (...checkpoints: ReturnType<typeof point>[]) => ({ checkpoints })

describe('Halt eines Laufs', () => {
  it('gilt, solange der Lauf pausiert ist, auch nach einem späten Ergebnis', () => {
    expect(haltOf(run(point(1, 'running'), point(2, 'paused', halt), point(3, 'paused')))).toEqual(halt)
    expect(haltOf(run(point(2, 'paused', halt), point(3, 'running')))).toBeUndefined()
  })
  it('nennt die jüngste Phase', () => {
    const waking = { ...halt, phase: 'waking' as const }
    expect(haltOf(run(point(2, 'paused', halt), point(3, 'paused', waking)))).toEqual(waking)
  })
  it('ist eine Pause von Hand nie', () => {
    const byHand = run(point(1, 'running'), point(2, 'paused'))
    expect(haltOf(byHand)).toBeUndefined()
    expect(haltedAt(byHand)).toBeUndefined()
    expect(haltedFor(byHand, 0, 100)).toBe(0)
  })
  it('zählt jeden Halt seit dem Beginn, den laufenden bis jetzt', () => {
    const twice = run(
      point(10, 'paused', halt),
      point(15, 'paused', halt),
      point(20, 'running'),
      point(50, 'paused', halt)
    )
    expect(haltedFor(twice, 0, 80)).toBe(40)
    expect(haltedFor(twice, 30, 80)).toBe(30)
    expect(haltedFor(twice, 15, 80)).toBe(35)
    expect(haltedAt(twice)).toBe(50)
    expect(haltEndedAt(twice)).toBeUndefined()
    expect(haltEndedAt(run(point(10, 'paused', halt), point(20, 'running')))).toBe(20)
  })
})
