import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/stashes.json'
import type { GitAnswer } from '@src/shared/git/git-availability'
import { MAX_STASH_FILES, stashFilesOf, stashListOf, stashSubjectOf } from '@src/shared/git/stashes'
import { changedFilesOf } from '@src/shared/git/worktree-details'

describe('Stashes aus `git stash list -z` (fixtures/git/stashes.json)', () => {
  it.each(table.lists)('$name', ({ run, expected }) => {
    expect(stashListOf(run as GitAnswer) ?? null).toEqual(expected)
  })

  it('ohne git nichts, nie „keine“', () => {
    expect(stashListOf({ reason: 'missing' })).toBeUndefined()
  })
})

describe('Branch und Nachricht aus dem Betreff des Reflogs', () => {
  it.each(table.subjects)('$name', ({ subject, expected }) => {
    expect(stashSubjectOf(subject)).toEqual(expected)
  })
})

describe('Dateien eines Stashes', () => {
  it.each(table.files)('$name liest wie die Dateien eines Commits', ({ run, expected }) => {
    expect(changedFilesOf(run as GitAnswer) ?? null).toEqual(expected)
  })

  it('verfolgte zuerst, dann die nicht verfolgten, je markiert', () => {
    const [tracked, untracked] = table.files.map(({ expected }) => expected) as [never[], never[]]
    const { files, fileCount } = stashFilesOf(tracked, untracked)
    expect(fileCount).toBe(3)
    expect(files.map(({ path, untracked: loose }) => [path, loose])).toEqual([
      ['liesmich.md', false],
      ['src/karte.ts', false],
      ['notiz.txt', true]
    ])
  })

  it('höchstens MAX_STASH_FILES, die Zahl zählt alle', () => {
    const many = Array.from({ length: MAX_STASH_FILES + 3 }, (_, at) => ({
      path: `f${at}`,
      from: null,
      change: 'modified' as const,
      added: 1,
      deleted: 0
    }))
    const { files, fileCount } = stashFilesOf(many, [])
    expect(files).toHaveLength(MAX_STASH_FILES)
    expect(fileCount).toBe(MAX_STASH_FILES + 3)
  })
})
