import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/worktree-squash.json'
import type { GitAnswer } from '@src/shared/git/git-availability'
import { MAX_SQUASH_PATH_CHARS, sameContentOf, squashPathsOf } from '@src/shared/git/worktree-squash'

describe('Pfade für den Vergleich nach einem Squash-Merge (fixtures/git/worktree-squash.json)', () => {
  it.each(table.paths)('$name', ({ paths, expected }) => {
    expect(squashPathsOf(paths) ?? null).toEqual(expected)
  })

  it('genau bis zur Grenze der Befehlszeile wird verglichen, darüber nicht', () => {
    // Je Pfad zählt ein Zeichen für den Abstand dazu.
    const path = 'p'.repeat(99)
    const fits = Array.from({ length: MAX_SQUASH_PATH_CHARS / 100 }, () => path)
    expect(squashPathsOf(fits)).toBe(fits)
    expect(squashPathsOf([...fits, 'x'])).toBeUndefined()
  })
})

describe('Gleicher Inhalt aus `git diff --quiet` (fixtures/git/worktree-squash.json)', () => {
  it.each(table.sameContent)('$name', ({ run, expected }) => {
    expect(sameContentOf(run as GitAnswer) ?? null).toBe(expected)
  })
})
