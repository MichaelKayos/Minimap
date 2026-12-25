/** Welche Git-Einstellungen einen Lauf sperren (ADR 0021), mit echtem `git` und seinen Herkunftsangaben. */
import { describe, expect, it } from 'vitest'
import { gitWorkflow } from '@src/main/git/port-commands'
import { realGitRepo } from './real-git'

describe('Git-Einstellungen vor einem Lauf (workflows/74)', () => {
  it.each([
    ['ohne eigene Einstellungen', [], true],
    ['mit dem Schalter für Einstellungen je Worktree', [['extensions.worktreeConfig', 'true']], true],
    ['mit einem Filter nur beim Nutzer, etwa Git LFS', [['--global', 'filter.lfs.clean', 'git-lfs clean']], true],
    ['mit Hooks im Repo', [['core.hooksPath', '.husky']], false],
    [
      'mit Hooks je Worktree',
      [
        ['extensions.worktreeConfig', 'true'],
        ['--worktree', 'core.hooksPath', '.husky']
      ],
      false
    ]
  ])(
    '%s',
    async (_, settings, expected) => {
      const { repo, cli, git } = await realGitRepo()
      for (const setting of settings) await git('config', ...setting)
      expect(await gitWorkflow(cli).safe(repo)).toEqual({ value: expected })
    },
    30000
  )
})
