import { expect, it } from 'vitest'
import { after, ENV, path, running, settled, started, ticket, world, worktreeOf } from './watcher-world'

it('lässt geänderte Autopilot-Worktrees hängen und startet nach dem Vorspulen wieder im selben Worktree', async () => {
  const w = world()
  const tree = worktreeOf('01')
  w.worktrees.push(tree)
  w.board.tickets = [ticket('01')]
  w.deps.sync = async () => ({ remote: 'team' })
  w.deps.afterFetch = async () => new Map([[tree.path, 'dirty' as const]])
  w.configure({ on: true, fetchMinutes: 5 })
  w.open()
  await settled()
  expect(started(w.start)).toEqual([])
  expect(w.autopilot.stateOf(ENV).stuck).toEqual([{ ticket: path('01'), worktree: tree.path, syncProblem: 'dirty' }])
  w.deps.afterFetch = async () => new Map()
  w.wakes.find((one) => !one.cancelled)!.run()
  await settled()
  expect(started(w.start)).toEqual([path('01')])
  expect(w.worktrees).toEqual([tree])
})

/** Lauf 01 endet an der Zeitgrenze; danach meldet der Abgleich mit dem Remote ein Problem am Worktree. */
async function stoppedWith(problem: 'dirty' | 'diverged') {
  const w = await running()
  w.deps.sync = async () => ({ remote: 'team' })
  w.deps.afterFetch = async () => new Map([[worktreeOf('01').path, problem]])
  w.configure({ on: true, fetchMinutes: 5 })
  await after(w, 120 * 60_000)
  w.wakes.findLast((one) => !one.cancelled && one.ms === 5 * 60_000)!.run()
  await settled()
  expect(w.autopilot.stateOf(ENV).stuck).toMatchObject([{ ticket: path('01'), syncProblem: problem }])
  return w
}

it('setzt nach einem Grenzstopp mit „Erneut starten“ im geänderten Worktree fort, auch nach einem Fehlstart, aber nie neben einer Session', async () => {
  const w = await stoppedWith('dirty')
  const failing = w.autopilot.retry(ENV, path('01'))
  await settled()
  w.fail('01', 'start-failed', { listed: false })
  expect(await failing).toMatchObject({ reason: 'start-failed' })
  await settled()
  const again = w.autopilot.retry(ENV, path('01'))
  await settled()
  w.succeed('01', 's-neu')
  expect(await again).toEqual({ sessionId: 's-neu' })
  await settled()
  expect(started(w.start)).toHaveLength(3)
  expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'working' })
  expect(started(w.start)).toHaveLength(3)
})

it('lehnt „Erneut starten“ auch nach einem Grenzstopp ab, wenn der Branch auseinandergelaufen ist, mit diesem Wort', async () => {
  const w = await stoppedWith('diverged')
  expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'diverged' })
  expect(started(w.start)).toHaveLength(1)
})

it('startet ein hängengebliebenes Ticket per Klick auch ohne Grenzstopp im geänderten Worktree', async () => {
  const w = world()
  const tree = worktreeOf('01')
  w.worktrees.push(tree)
  w.deps.sync = async () => ({ remote: 'team' })
  w.deps.afterFetch = async () => new Map([[tree.path, 'dirty' as const]])
  w.board.tickets = [ticket('01')]
  w.configure({ on: true, fetchMinutes: 5 })
  w.open()
  await settled()
  expect(started(w.start)).toEqual([])
  expect(w.autopilot.stateOf(ENV).stuck).toMatchObject([{ ticket: path('01'), syncProblem: 'dirty' }])
  const again = w.autopilot.retry(ENV, path('01'))
  await settled()
  w.succeed('01', 's-neu')
  expect(await again).toEqual({ sessionId: 's-neu' })
  expect(started(w.start)).toEqual([path('01')])
})
