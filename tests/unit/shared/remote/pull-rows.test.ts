import { expect, it } from 'vitest'
import { worksIn } from '@src/shared/remote/pull-rows'

const folders = ['/p', '/p/w/1', '/p/w/10'].map((path) => ({ path }))
const at = (cwd: string, tree: string, worktree?: string) =>
  worksIn({ cwd, ...(worktree !== undefined && { worktree }) }, tree, folders, 'posix')

it('zählt den innersten Worktree, der den Ordner der Session enthält', () => {
  expect(at('/p/w/1/src', '/p/w/1')).toBe(true)
  expect(at('/p/w/1/src', '/p')).toBe(false)
  expect(at('/p/w/10', '/p/w/1')).toBe(false)
  expect(at('/p/src', '/p')).toBe(true)
  expect(at('/fremd', '/p')).toBe(false)
})

it('nimmt den festgestellten Worktree vor dem Ordner', () => {
  expect(at('/p', '/p/w/1', '/p/w/1')).toBe(true)
  expect(at('/p/w/1', '/p/w/1', '/p')).toBe(false)
})
