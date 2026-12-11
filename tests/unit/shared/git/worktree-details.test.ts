import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/worktree-details.json'
import type { GitAnswer } from '@src/shared/git/git-availability'
import { changedFilesOf, commitLogOf, uncommittedOf } from '@src/shared/git/worktree-details'

describe('Commits des Branches aus `git log -z` (fixtures/git)', () => {
  it.each(table.commitLogs)('$name', ({ run, expected }) => {
    expect(commitLogOf(run as GitAnswer) ?? null).toEqual(expected)
  })
})

describe('Committete Dateien aus `git diff -z --raw --numstat` (fixtures/git)', () => {
  it.each(table.changedFiles)('$name', ({ run, expected }) => {
    expect(changedFilesOf(run as GitAnswer) ?? null).toEqual(expected)
  })
})

describe('Nicht committete Dateien aus `git status --porcelain=v2 -z` (fixtures/git)', () => {
  it.each(table.uncommitted)('$name', ({ output, expected }) => {
    expect(uncommittedOf(output) ?? null).toEqual(expected)
  })
})
