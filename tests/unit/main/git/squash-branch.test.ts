import { describe, expect, it } from 'vitest'
import { deletePlanned } from '@src/main/git/squash-branch'
import type { GitRun } from '@src/main/ports/git-cli'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { fakeWorktreeFiles } from '../../../fakes/worktree-files'

/** Den Branch nach einem Squash-Merge nur auf dem geprüften Commit löschen (worktree-management/17, Q37). */
const TIP = 'd7d5b1d2bdd3804e9bdae2c103695137a670671a'
const BRANCH = 'minimap/board/12-a'

/** `git worktree list --porcelain`: der Hauptordner auf `main`, dazu Worktrees mit ihrem Branch. */
function listing(linked: { path: string; branch: string }[] = []): GitRun {
  const block = ({ path, branch }: { path: string; branch: string }) =>
    `worktree ${path}\nHEAD ${TIP}\nbranch refs/heads/${branch}\n`
  return gitOutput([block({ path: '/repo', branch: 'main' }), ...linked.map(block)].join('\n') + '\n')
}

const sourcesOf = (cli: ReturnType<typeof fakeGitCli>) => ({
  cli,
  files: fakeWorktreeFiles(['/repo']),
  platform: 'posix' as const
})
const squash = { branch: BRANCH, squash: true, tip: TIP }
const deletions = (cli: ReturnType<typeof fakeGitCli>) =>
  cli.calls.filter(({ command }) => ['deleteBranch', 'forceDeleteBranch', 'deleteBranchAt'].includes(command))

describe('deletePlanned: welcher Weg den Branch löscht', () => {
  it('nach Squash nur auf dem geprüften Commit, mit update-ref', async () => {
    const cli = fakeGitCli({ listWorktrees: listing(), deleteBranchAt: gitOutput('') })
    expect(await deletePlanned('/repo', squash, sourcesOf(cli))).toMatchObject({ exitCode: 0 })
    expect(deletions(cli).map(({ command, args }) => [command, args])).toEqual([
      ['deleteBranchAt', ['/repo', BRANCH, TIP]]
    ])
  })

  it('kam inzwischen ein Commit dazu, verweigert Git, und der Branch bleibt', async () => {
    const moved = `error: cannot lock ref 'refs/heads/${BRANCH}': is at abc but expected ${TIP}\n`
    const cli = fakeGitCli({ listWorktrees: listing(), deleteBranchAt: { stdout: '', stderr: moved, exitCode: 1 } })
    expect(await deletePlanned('/repo', squash, sourcesOf(cli))).toMatchObject({ exitCode: 1 })
  })

  it('steht der Branch irgendwo ausgecheckt, löscht es ihn nicht', async () => {
    const cli = fakeGitCli({ listWorktrees: listing([{ path: '/repo.worktrees/anders', branch: BRANCH }]) })
    expect(await deletePlanned('/repo', squash, sourcesOf(cli))).toBeUndefined()
    expect(deletions(cli)).toEqual([])
  })

  it('ohne geprüften Commit versucht es nichts', async () => {
    const cli = fakeGitCli({ listWorktrees: listing() })
    expect(await deletePlanned('/repo', { ...squash, tip: null }, sourcesOf(cli))).toBeUndefined()
    expect(deletions(cli)).toEqual([])
  })

  it('ohne Squash mit branch -d', async () => {
    const cli = fakeGitCli({ deleteBranch: gitOutput('') })
    await deletePlanned('/repo', { ...squash, squash: false }, sourcesOf(cli))
    expect(deletions(cli).map(({ command }) => command)).toEqual(['deleteBranch'])
  })
})
