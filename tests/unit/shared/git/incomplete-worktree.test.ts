import { describe, expect, it } from 'vitest'
import cases from '@fixtures/git/incomplete-worktree.json'
import { discardRefusal } from '@src/shared/git/incomplete-worktree'

/** Den halb angelegten Worktree verwerfen, nur wenn alle drei Bedingungen gelten (worktree-management/17, Q42). */
describe('discardRefusal', () => {
  it.each(cases.refusal)('$name', ({ facts, reason }) => {
    expect(discardRefusal({ ahead: undefined, ...facts }) ?? null).toBe(reason)
  })
})
