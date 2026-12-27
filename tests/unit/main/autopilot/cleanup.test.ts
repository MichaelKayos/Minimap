import { it, expect, vi } from 'vitest'
import { cleanupOwned, withoutHalted } from '@src/main/autopilot/cleanup'
import { ENV, path, worktreeOf, world } from './watcher-world'
import { sid } from '@tests/fakes/session-id'
import { session } from '../../builders'

it('räumt nur eigene gemergte Worktrees ohne Session auf und merkt die Entfernung', async () => {
  const {
    deps: { runs }
  } = world()
  const trees = ['01', '02', '03', '04', '05', '06', '07'].map(worktreeOf)
  for (const tree of trees.slice(0, 5)) tree.automaticBranch = tree.branch!
  trees[6]!.automaticBranch = 'minimap/f/07-original'
  for (const tree of trees.slice(1)) tree.state = { kind: 'merged', squash: true }
  runs.update(ENV, () =>
    trees
      .slice(0, 4)
      .concat(trees.slice(5))
      .map((tree) => ({
        start: 1,
        end: 3,
        ticket: path(tree.owner.kind === 'ticket' ? tree.owner.number : ''),
        worktree: tree.path,
        result: 'in-review',
        sessionId: sid('a')
      }))
  )
  const clean = vi.fn(async () => true)
  const sessions = [session({ id: sid('b'), worktree: trees[1]!.path, location: 'background', status: 'running' })]
  trees[2]!.lockedByOther = true
  await cleanupOwned(ENV, trees, runs, 'posix', async () => sessions, clean)
  expect(clean.mock.calls).toEqual([[trees[3]]])
  expect(runs.runs(ENV).filter((run) => run.cleanedAt)).toMatchObject([{ ticket: path('04') }])
  await cleanupOwned(ENV, trees, runs, 'posix', async () => undefined, clean)
  expect(clean).toHaveBeenCalledTimes(1)
})

it('lässt den Worktree eines Tickets stehen, dessen Session für eine Fastlane ruht', async () => {
  const {
    deps: { runs }
  } = world()
  const trees = ['01', '02'].map(worktreeOf)
  for (const tree of trees)
    Object.assign(tree, { automaticBranch: tree.branch, state: { kind: 'merged', squash: true } })
  const run = (number: string) => ({
    start: 1,
    ticket: path(number),
    worktree: worktreeOf(number).path,
    result: 'running' as const,
    sessionId: sid(number)
  })
  runs.update(ENV, () => [{ ...run('01'), halt: { phase: 'halted', at: 2 } }, run('02')])
  const clean = vi.fn(async () => true)
  await cleanupOwned(ENV, trees, runs, 'posix', async () => [], clean)
  expect(clean.mock.calls).toEqual([[trees[1]]])
  expect(withoutHalted(trees, runs.runs(ENV), 'posix')).toEqual([trees[1]])
})
