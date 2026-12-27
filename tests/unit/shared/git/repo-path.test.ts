import { describe, expect, it } from 'vitest'
import table from '@fixtures/git/repo-path.json'
import { isSafeRepoPath, isWorktreeGitDir } from '@src/shared/git/repo-path'

describe('Pfade für schreibende Befehle (fixtures/git/repo-path.json)', () => {
  it.each(table.paths)('$path → $expected', ({ path, expected }) => {
    expect(isSafeRepoPath(path)).toBe(expected)
  })

  it('ein sehr langer Pfad startet nicht', () => {
    expect(isSafeRepoPath('a'.repeat(4097))).toBe(false)
  })

  it.each(table.gitDirs)('Git-Ordner $gitDir ist Worktree: $expected', ({ gitDir, expected }) => {
    expect(isWorktreeGitDir(gitDir)).toBe(expected)
  })
})
