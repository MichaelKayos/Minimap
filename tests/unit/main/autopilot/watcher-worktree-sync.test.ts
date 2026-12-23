import { expect, it } from 'vitest'
import { ENV, path, settled, started, ticket, world, worktreeOf } from './watcher-world'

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
  expect(await w.autopilot.retry(ENV, path('01'))).toEqual({ reason: 'unknown' })
  expect(started(w.start)).toEqual([])
  w.deps.afterFetch = async () => new Map()
  w.wakes.find((one) => !one.cancelled)!.run()
  await settled()
  expect(started(w.start)).toEqual([path('01')])
  expect(w.worktrees).toEqual([tree])
})
