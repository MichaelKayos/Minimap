import { describe, expect, it } from 'vitest'
import table from '../../../../fixtures/git/worktree.json'
import { gitAvailability, type GitAnswer } from '../../../../src/shared/git/git-availability'

describe('Ob Git für Worktrees taugt (fixtures/git)', () => {
  it.each(table.availability)('$name', ({ version, head, expected }) => {
    expect(gitAvailability(version as GitAnswer, head as GitAnswer)).toBe(expected)
  })
})
