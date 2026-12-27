import { expect, it } from 'vitest'
import { commitOf, sameWorktreeDiff, type WorktreeDiffTarget } from '@src/shared/git/worktree-diff'

const branch: WorktreeDiffTarget = { worktree: '/w', comparison: { kind: 'branch' }, path: 'a.ts' }
const inCommit = (hash: string): WorktreeDiffTarget => ({ ...branch, comparison: { kind: 'commit', hash } })

it('zwei Ziele meinen denselben Diff nur mit gleichem Worktree, Vergleich, Commit und Pfad', () => {
  expect(sameWorktreeDiff(branch, { ...branch, comparison: { kind: 'branch' } })).toBe(true)
  expect(sameWorktreeDiff(branch, { ...branch, worktree: null })).toBe(false)
  expect(sameWorktreeDiff(branch, { ...branch, path: 'b.ts' })).toBe(false)
  expect(sameWorktreeDiff(branch, { ...branch, comparison: { kind: 'uncommitted' } })).toBe(false)
  expect(sameWorktreeDiff(branch, inCommit('a'))).toBe(false)
  expect(sameWorktreeDiff(inCommit('a'), inCommit('a'))).toBe(true)
  expect(sameWorktreeDiff(inCommit('a'), inCommit('b'))).toBe(false)
})

it('commitOf nennt den Commit nur bei einem einzelnen', () => {
  expect(commitOf({ kind: 'commit', hash: 'a' })).toBe('a')
  expect(commitOf({ kind: 'branch' })).toBeNull()
})
