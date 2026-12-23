import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { describe, expect, it, vi } from 'vitest'
import { createWorktrees } from '@src/main/git/worktree-watch'
import type { AppData } from '@src/main/ports/app-data'
import type { GitRun } from '@src/main/ports/git-cli'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { CLEAN, folders, HEAD, listing, VERSION } from './worktree-watch-fakes'

/**
 * „Worktree anlegen“ abbrechen (worktree-management/19, Q40): Führt Git den
 * halben Worktree, entfernt Minimap ihn gleich wieder (Q42), samt Branch.
 */
describe('createWorktrees: Anlegen abbrechen', () => {
  const HALF = '/repo.worktrees/session-7f3a'

  function world(answers: { countCommits?: GitRun; forceRemoveWorktree?: GitRun } = {}) {
    const stop = new AbortController()
    let added = false
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listBranches: gitOutput('refs/heads/main\n'),
      status: CLEAN,
      // Der Abbruch kommt, während Git anlegt; danach führt Git den halben Worktree, gesperrt.
      addWorktree: () => {
        added = true
        stop.abort()
        return { reason: 'failed' }
      },
      listWorktrees: () =>
        added ? listing([{ path: HALF, branch: 'minimap/session-7f3a', locked: true }]) : listing([]),
      countCommits: answers.countCommits ?? gitOutput('0\n'),
      unlockWorktree: gitOutput(''),
      lockWorktree: gitOutput(''),
      forceRemoveWorktree: answers.forceRemoveWorktree ?? gitOutput(''),
      forceDeleteBranch: gitOutput('')
    })
    const rootsChanged = vi.fn()
    const worktrees = createWorktrees({
      cli,
      files: folders('/repo', HALF),
      platform: 'posix',
      log: { error: vi.fn() },
      worktreeProfile: jsonWorktrees({ read: () => undefined, setKey: vi.fn(), update: vi.fn() } as unknown as AppData),
      rootsChanged
    })
    return { cli, worktrees, stop, rootsChanged }
  }
  const request = { kind: 'new', base: 'main', short: '7f3a' } as const
  const called = (cli: ReturnType<typeof fakeGitCli>, command: string) =>
    cli.calls.filter((call) => call.command === command).map(({ args }) => args)

  it('der halbe Worktree geht mit --force, sein Branch mit -D; das Ergebnis heißt `cancelled`', async () => {
    const { cli, worktrees, stop, rootsChanged } = world()
    expect(await worktrees.create('/repo', request, stop.signal)).toEqual({ reason: 'cancelled' })
    expect(called(cli, 'forceRemoveWorktree')).toEqual([['/repo', HALF]])
    expect(called(cli, 'forceDeleteBranch')).toEqual([['/repo', 'minimap/session-7f3a']])
    expect(worktrees.rootsOf('/repo')).toEqual([])
    expect(rootsChanged).toHaveBeenCalled()
  })

  it('hat der Branch schon Commits, bleibt der Worktree unvollständig, wie nach einem Scheitern', async () => {
    const { cli, worktrees, stop } = world({ countCommits: gitOutput('1\n') })
    expect(await worktrees.create('/repo', request, stop.signal)).toEqual({ reason: 'incomplete', worktree: HALF })
    expect(called(cli, 'forceRemoveWorktree')).toEqual([])
  })

  it('verweigert Git das Entfernen, bleibt er unvollständig: „Entfernen“ und „Erneut anlegen“ wie gehabt', async () => {
    const { worktrees, stop } = world({ forceRemoveWorktree: gitOutput('', 128) })
    expect(await worktrees.create('/repo', request, stop.signal)).toEqual({ reason: 'incomplete', worktree: HALF })
  })
})
