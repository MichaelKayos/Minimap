/** Die Fastlane des Rechners (workflows/88): Features, Neustart, abgelehnte Halte und zwei Umgebungen am selben Repository. */
import { describe, expect, it } from 'vitest'
import { labels, pull } from '@tests/fakes/watched-pulls'
import { rechner } from './fastlane-harness'

const lane = (number: number, ...more: string[]) => pull(number, { labels: labels('fastlane', ...more) })
const ticket = (feature: string) => ({ kind: 'ticket', path: `.scratch/${feature}/issues/01-a.md` })

/** Links arbeitet `alt` an Pull Request 1; rechts beginnt `eilig` an der Fastlane 2. */
async function halted() {
  const office = rechner()
  const [left, right] = [office.place('links'), office.place('rechts')]
  left.state.pulls = [pull(1)]
  right.state.pulls = [lane(2)]
  const [slow, fast] = [left.autopilot('umsetzen'), right.autopilot('umsetzen')]
  slow.run('alt', 1)
  await office.tick(left)
  fast.run('eilig', 2)
  await office.tick(right)
  return { ...office, left, right, slow, fast }
}

describe('Ein Feature als Fastlane', () => {
  async function feature(trigger = ticket('eilig')) {
    const office = rechner()
    const [left, right] = [office.place('links'), office.place('rechts')]
    const [slow, fast] = [left.autopilot('umsetzen'), right.autopilot('ticket', trigger)]
    slow.run('alt', 1)
    right.state.feature = true
    fast.run('eilig')
    await office.tick(left)
    return { ...office, left, right, fast }
  }

  it('hält wie ein Pull Request, bis alle Tickets in der Prüfspalte stehen', async () => {
    const { status, tick, left, right, fast } = await feature()
    expect(status('alt')).toBe('paused')
    expect(right.seat.turnOf(fast.row, fast.item())).toBe('first')
    right.state.feature = undefined
    await tick(right)
    expect(status('alt')).toBe('paused')
    right.state.feature = false
    await tick(left)
    expect(status('alt')).toBe('running')
  })

  it('gilt auch für einen Autopiloten, der auf die spec.md des Features hört', async () => {
    const { status } = await feature({ kind: 'feature', path: '.scratch/eilig/spec.md' })
    expect(status('alt')).toBe('paused')
  })

  it('lässt keinem Ticket eines anderen Features den Vortritt', async () => {
    const { tick, right, step } = await feature()
    const other = right.autopilot('anderes', ticket('langsam'))
    expect(right.seat.turnOf(other.row, other.item())).toBe('later')
    step('eilig', 'completed')
    await tick(right, 3)
    right.state.feature = false
    await tick(right)
    expect(right.seat.turnOf(other.row, other.item())).toBe('free')
  })
})

describe('Nach dem Start der App', () => {
  it('wartet eine Minute, ob sich die Fastlane zeigt, und startet so lange nichts', async () => {
    const { restart, status, tick, left, right, slow } = await halted()
    restart()
    right.state.open = false
    left.sit()
    await tick(left)
    expect(status('alt')).toBe('paused')
    expect(left.seat.turnOf(slow.row, slow.item(4))).toBe('later')
    expect(left.seat.holds()).toBe(true)
    await tick(left, 1.5)
    expect(status('alt')).toBe('running')
    expect(left.seat.turnOf(slow.row, slow.item(4))).toBe('free')
  })

  it('hält nichts Neues an, solange GitHub nicht gelesen ist: Es könnte die Fastlane selbst sein', async () => {
    const { restart, status, tick, left, right, slow } = await halted()
    left.controls.halts.halt.mockResolvedValue({ reason: 'taken-over' })
    // Er stünde in der Reihe vor der Fastlane, und sein Halt gelang nicht.
    slow.run('übernommen', 3)
    await tick(left)
    restart()
    for (const { state } of [left, right]) state.offline = true
    left.sit()
    right.sit()
    right.controls.halts.halt.mockClear()
    await tick(left)
    await tick(left, 5)
    expect([status('alt'), status('übernommen'), status('eilig')]).toEqual(['paused', 'running', 'running'])
    expect(right.controls.halts.halt).not.toHaveBeenCalled()
  })

  it('hält wieder an, wenn die Umgebung der Fastlane später öffnet', async () => {
    const { restart, status, tick, left, right } = await halted()
    restart()
    right.state.open = false
    left.sit()
    await tick(left, 2)
    right.state.open = true
    right.sit()
    await tick(right)
    expect(status('alt')).toBe('paused')
  })

  it('bleibt mit unlesbarem GitHub angehalten, solange ein Lauf arbeitet, und geht dann weiter', async () => {
    const { restart, status, tick, left, right } = await halted()
    restart()
    left.state.offline = true
    right.state.offline = true
    left.sit()
    right.sit()
    await tick(left)
    await tick(left, 60)
    expect(status('alt')).toBe('paused')
    right.state.resting.add('eilig')
    await tick(left)
    expect(status('alt')).toBe('running')
  })
})

describe('Ein Halt, der nicht gelingt', () => {
  it.each([
    ['nie wieder, solange sich der Lauf nicht bewegt', 'failed', 60, 1],
    ['nach einer halben Minute wieder', 'unavailable', 1, 2]
  ] as const)('kommt %s (%s)', async (_, reason, minutes, calls) => {
    const { place, tick } = rechner()
    const [left, right] = [place('links'), place('rechts')]
    left.controls.halts.halt.mockResolvedValue({ reason })
    right.state.pulls = [lane(2)]
    left.autopilot('umsetzen').run('alt', 1)
    right.autopilot('umsetzen').run('eilig', 2)
    await tick(left)
    await tick(left)
    expect(left.controls.halts.halt).toHaveBeenCalledTimes(1)
    await tick(left, minutes)
    expect(left.controls.halts.halt).toHaveBeenCalledTimes(calls)
  })

  it('wird zurückgenommen, wenn die Fastlane endet, bevor der Lauf stand', async () => {
    const { place, tick, step } = rechner()
    const [left, right] = [place('links'), place('rechts')]
    left.controls.halts.halt.mockResolvedValue({ state: 'halting' })
    right.state.pulls = [lane(2)]
    left.autopilot('umsetzen').run('alt', 1)
    right.autopilot('umsetzen').run('eilig', 2)
    await tick(left)
    expect(left.controls.halts.resume).not.toHaveBeenCalled()
    step('eilig', 'cancelled')
    await tick(left)
    expect(left.controls.halts.resume).toHaveBeenCalledWith('alt', expect.anything())
  })

  it('ändert nichts, solange das Laufjournal nicht lesbar ist', async () => {
    const { world, status, tick, left, right } = await halted()
    world.unreadable = true
    right.state.pulls = []
    await tick(left)
    world.unreadable = false
    expect(status('alt')).toBe('paused')
  })
})

it('gibt eine zweite Fastlane auf, deren angehaltener Lauf sich nicht wecken lässt', async () => {
  const { status, tick, left, right } = await halted()
  left.state.pulls = [lane(1)]
  left.autopilot('anderes').run('übrig', 3)
  await tick(left)
  expect(status('übrig')).toBe('paused')
  left.controls.halts.resume.mockImplementation(async (runId) =>
    runId === 'alt' ? { reason: 'later' } : { state: 'resumed' }
  )
  right.state.pulls = []
  await tick(left)
  await tick(left, 20)
  expect(left.controls.halts.resume).not.toHaveBeenCalledWith('übrig', expect.anything())
  await tick(left, 11)
  expect(left.controls.halts.resume).toHaveBeenCalledWith('übrig', expect.anything())
})

describe('Zwei Umgebungen am selben Repository', () => {
  function shared() {
    const office = rechner()
    const [left, right] = [office.place('links', 'org/demo'), office.place('rechts', 'org/demo')]
    return { ...office, left, right, mine: left.autopilot('umsetzen'), other: right.autopilot('umsetzen') }
  }

  it('überlässt den Pull Request der, die ihn schon bearbeitet', async () => {
    const { tick, left, right, mine, other } = shared()
    const review = right.autopilot('review')
    mine.run('erster', 5)
    await tick(left)
    expect(right.seat.turnOf(other.row, other.item(5))).toBe('done')
    expect(right.seat.turnOf(review.row, review.item(5))).toBe('later')
    expect(right.seat.turnOf(other.row, other.item(6))).toBe('free')
    expect(left.seat.turnOf(mine.row, mine.item(5))).toBe('free')
  })

  it('lässt die andere wieder zu, wenn die erste schließt', async () => {
    const { tick, left, right, mine, other } = shared()
    mine.run('erster', 5)
    await tick(left)
    left.state.open = false
    await tick(right)
    expect(right.seat.turnOf(other.row, other.item(5))).toBe('free')
  })
})
