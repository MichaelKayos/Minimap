import { describe, expect, it } from 'vitest'
import { readBranches, type GitBarSources } from '@src/main/git/git-bar'
import type { GitFiles } from '@src/main/ports/git-files'
import { fakeGitCli, gitOutput } from '@tests/fakes/git-cli'

const repoFiles: GitFiles = {
  kind: async (entry) => (entry === '/repo/.git' ? 'directory' : undefined),
  readText: async () => undefined
}

const LOCAL_OUT = [
  '*\x00refs/heads/main\x00origin/main\x00>\x00[ahead 1]\x001700000100\x00/repo',
  ' \x00refs/heads/wt-branch\x00\x00\x00\x001700000050\x00/repo/.claude/worktrees/wt-1'
].join('\n')

const REMOTE_OUT = [
  'refs/remotes/origin/HEAD\x00refs/remotes/origin/main\x001700000100\x00Ada\x00Init',
  'refs/remotes/origin/main\x00\x001700000100\x00Ada\x00Init',
  'refs/remotes/origin/feature/x\x00\x001700000090\x00Grace\x00Add X'
].join('\n')

function sources(answers: Parameters<typeof fakeGitCli>[0]) {
  const cli = fakeGitCli(answers)
  return {
    cli,
    sources: { cli, files: repoFiles, platform: 'posix', readText: async () => undefined } satisfies GitBarSources
  }
}

describe('readBranches (git-integration/11)', () => {
  it('liest lokale und Remote-Branches im obersten Ordner des Checkouts', async () => {
    const { cli, sources: git } = sources({
      localBranches: gitOutput(LOCAL_OUT),
      remoteBranches: gitOutput(REMOTE_OUT)
    })

    expect(await readBranches('/repo/sub', git)).toEqual({
      ok: true,
      defaultRemote: 'main',
      local: [
        {
          name: 'main',
          current: true,
          upstream: 'origin/main',
          ahead: 1,
          behind: 0,
          time: 1700000100_000,
          worktree: null
        },
        {
          name: 'wt-branch',
          current: false,
          upstream: null,
          ahead: 0,
          behind: 0,
          time: 1700000050_000,
          worktree: 'wt-1'
        }
      ],
      remote: [
        { name: 'main', time: 1700000100_000, author: 'Ada', subject: 'Init' },
        { name: 'feature/x', time: 1700000090_000, author: 'Grace', subject: 'Add X' }
      ]
    })
    expect(cli.calls).toEqual([
      { command: 'localBranches', args: ['/repo'] },
      { command: 'remoteBranches', args: ['/repo'] }
    ])
  })

  it('meldet no-repo außerhalb eines Repos, missing ohne Git und git bei unlesbarer Ausgabe', async () => {
    const none = sources({})
    expect(await readBranches('/anderswo', none.sources)).toEqual({ ok: false, reason: 'no-repo' })
    expect(none.cli.calls).toEqual([])

    expect(await readBranches('/repo', none.sources)).toEqual({ ok: false, reason: 'missing' })

    const brokenRemote = sources({
      localBranches: gitOutput(LOCAL_OUT),
      remoteBranches: gitOutput('kaputt')
    }).sources
    expect(await readBranches('/repo', brokenRemote)).toEqual({ ok: false, reason: 'git' })
  })
})
