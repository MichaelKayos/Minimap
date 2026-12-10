import { describe, expect, it } from 'vitest'
import { fakeGitCli, gitOutput } from '../../../../fakes/git-cli'

describe('fakeGitCli: Ersatz für den Port GitCli', () => {
  it('ohne Angabe fehlt git bei jedem Befehl', async () => {
    const cli = fakeGitCli()
    const runs = await Promise.all([
      cli.version(),
      cli.status('/r'),
      cli.head('/r'),
      cli.currentBranch('/r'),
      cli.listBranches('/r'),
      cli.addWorktree('/r', { path: '/w', branch: 'b', base: 'main' }),
      cli.listWorktrees('/r'),
      cli.countCommits('/r', 'main', 'b'),
      cli.isMerged('/r', 'b', 'main'),
      cli.unlockWorktree('/r', '/w'),
      cli.removeWorktree('/r', '/w'),
      cli.deleteBranch('/r', 'b'),
      cli.pruneWorktrees('/r')
    ])
    expect(runs.every((run) => 'reason' in run && run.reason === 'missing')).toBe(true)
  })

  it('antwortet je Befehl und merkt sich die Aufrufe', async () => {
    const cli = fakeGitCli({
      listWorktrees: gitOutput('worktree /r\nbare\n\n'),
      countCommits: (_repo, base, branch) => gitOutput(base === 'main' && branch === 'b' ? '2\n' : '0\n')
    })
    expect(await cli.listWorktrees('/r')).toEqual(gitOutput('worktree /r\nbare\n\n'))
    expect(await cli.countCommits('/r', 'main', 'b')).toEqual(gitOutput('2\n'))
    expect(cli.calls).toEqual([
      { command: 'listWorktrees', args: ['/r'] },
      { command: 'countCommits', args: ['/r', 'main', 'b'] }
    ])
  })
})
