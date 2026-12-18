import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/history.json'
import { commitMessageOf } from '@src/shared/git/commit-details'
import type { GitAnswer } from '@src/shared/git/git-availability'
import { historyLogOf, isMerge, refsOf } from '@src/shared/git/history'
import { changedFilesOf } from '@src/shared/git/worktree-details'
import { commitCountOf } from '@src/shared/git/worktree-output'

describe('Verlauf aus `git log -z` (fixtures/git/history.json)', () => {
  it.each(table.logs)('$name', ({ run, expected }) => {
    expect(historyLogOf(run as GitAnswer) ?? null).toEqual(expected)
  })
})

describe('Zahl der zusammengeführten Commits aus `git rev-list --count`', () => {
  it.each(table.counts)('$name', ({ run, expected }) => {
    expect(commitCountOf(run as GitAnswer) ?? null).toBe(expected)
  })
})

describe('Nachricht eines Commits aus `git show -s -z` (fixtures/git/history.json)', () => {
  it.each(table.messages)('$name', ({ run, expected }) => {
    expect(commitMessageOf(run as GitAnswer) ?? null).toEqual(expected)
  })
})

describe('Dateien eines Commits aus `git show -m --first-parent -z --raw --numstat`', () => {
  it.each(table.files)('$name', ({ run, expected }) => {
    expect(changedFilesOf(run as GitAnswer) ?? null).toEqual(expected)
  })
})

describe('Namen aus %D', () => {
  it('lässt „HEAD -> “ weg und behält einen losgelösten HEAD', () => {
    expect(refsOf('HEAD -> main, origin/main, tag: v1')).toEqual(['main', 'origin/main', 'tag: v1'])
    expect(refsOf('HEAD')).toEqual(['HEAD'])
    expect(refsOf('')).toEqual([])
  })

  it('erkennt einen Merge an mehr als einem Elter', () => {
    expect(isMerge({ parents: ['a', 'b'] })).toBe(true)
    expect(isMerge({ parents: ['a'] })).toBe(false)
  })
})
