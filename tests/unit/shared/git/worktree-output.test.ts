import { describe, expect, it } from 'vitest'
import table from '../../../../fixtures/git/worktree.json'
import type { GitAnswer } from '../../../../src/shared/git/git-availability'
import {
  commitCountOf,
  committedPathsOf,
  currentBranchOf,
  mergedOf,
  parseWorktreeList
} from '../../../../src/shared/git/worktree-output'

describe('Worktrees aus `git worktree list --porcelain` (fixtures/git)', () => {
  it.each(table.worktrees)('$name', ({ output, expected }) => {
    expect(parseWorktreeList(output) ?? null).toEqual(expected)
  })

  it('liest auch Zeilenenden mit Wagenrücklauf', () => {
    const output =
      'worktree C:/repos/a\r\nHEAD d7d5b1d2bdd3804e9bdae2c103695137a670671a\r\nbranch refs/heads/main\r\n\r\n'
    expect(parseWorktreeList(output)?.[0]).toMatchObject({ path: 'C:/repos/a', branch: 'main' })
  })
})

describe('Commits voraus aus `git rev-list --count` (fixtures/git)', () => {
  it.each(table.commitCounts)('$name', ({ run, expected }) => {
    expect(commitCountOf(run as GitAnswer) ?? null).toBe(expected)
  })
})

describe('Auf dem Branch committete Pfade aus `git diff --name-only -z` (fixtures/git)', () => {
  it.each(table.committedPaths)('$name', ({ run, expected }) => {
    expect(committedPathsOf(run as GitAnswer) ?? null).toEqual(expected)
  })
})

describe('Zusammengeführt aus `git merge-base --is-ancestor` (fixtures/git)', () => {
  it.each(table.merged)('$name', ({ run, expected }) => {
    expect(mergedOf(run as GitAnswer) ?? null).toBe(expected)
  })
})

describe('Aktueller Branch aus `git symbolic-ref` (fixtures/git)', () => {
  it.each(table.currentBranches)('$name', ({ run, expected }) => {
    expect(currentBranchOf(run as GitAnswer) ?? null).toBe(expected)
  })
})
