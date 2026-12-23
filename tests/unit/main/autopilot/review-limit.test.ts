import { expect, it } from 'vitest'
import { readAutopilotConfig } from '@src/shared/autopilot/config'
import { ENV, path, settled, started, ticket, world, worktreeOf } from './watcher-world'

it('liest nur nichtnegative ganze Prüfgrenzen', () => {
  expect(readAutopilotConfig({ reviewLimit: 0 }).reviewLimit).toBe(0)
  for (const reviewLimit of [-1, 1.5, '5']) expect(readAutopilotConfig({ reviewLimit }).reviewLimit).toBeUndefined()
})

it.each([undefined, 0, 1])('zählt nur eigene ungemergte Prüfungen bei Grenze %s', async (reviewLimit) => {
  const w = world()
  const ids = ['01', '02', '03', '04', '05', '06']
  w.board.tickets = [...ids.map((id) => ticket(id, { stage: 'verify' })), ticket('07')]
  w.worktrees.push(...ids.map(worktreeOf))
  for (const tree of w.worktrees.slice(0, 5)) tree.automaticBranch = tree.branch!
  w.deps.runs.update(ENV, () =>
    ids
      .slice(3)
      .map((id) => ({ ticket: path(id), worktree: worktreeOf(id).path, start: 10, result: 'running' as const }))
  )
  w.configure({ on: true, reviewLimit })
  w.open()
  await settled()
  expect(started(w.start)).toEqual(reviewLimit === 0 ? [path('07')] : [])
  if (reviewLimit !== 0) expect(w.published.at(-1)?.waitingReview).toBe(5)
  for (const tree of w.worktrees.slice(0, 5)) tree.state = { kind: 'merged', squash: true }
  w.refresh()
  await settled()
  expect(started(w.start)).toEqual([path('07')])
})

it('prüft den aktuellen HEAD auch nach einem Wechsel der Basis', async () => {
  const w = world()
  const tree = worktreeOf('01')
  tree.automaticBranch = tree.branch!
  tree.head = 'a'.repeat(40)
  tree.state = { kind: 'merged' }
  w.worktrees.push(tree)
  w.board.tickets = [ticket('01', { stage: 'verify' }), ticket('02')]
  w.deps.merged = async () => false
  w.configure({ on: true, reviewLimit: 1 })
  w.open()
  await settled()
  expect(started(w.start)).toEqual([])
  w.deps.merged = async () => true
  w.refresh()
  await settled()
  expect(started(w.start)).toEqual([path('02')])
})
