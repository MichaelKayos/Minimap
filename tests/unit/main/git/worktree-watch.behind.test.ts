import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { describe, expect, it, vi } from 'vitest'
import { createWorktrees } from '@src/main/git/worktree-watch'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { AppData } from '@src/main/ports/app-data'
import type { GitRun } from '@src/main/ports/git-cli'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { CLEAN, folders, HEAD, listing, settle, VERSION } from './worktree-watch-fakes'
import { fakePage } from '@tests/fakes/connection'

const WORKTREE = '/repo.worktrees/a-01'
const BRANCH = 'minimap/a/01-eins'

const page = (id: number) => ({ ...fakePage(id), isClosed: () => false, send: vi.fn() }) as unknown as Page

/** Der Beobachter mit einem Worktree; `ahead` und `behind` antworten auf `rev-list` in beide Richtungen. */
function watched(answers: {
  head: () => string
  ahead: () => GitRun
  behind: () => GitRun
  /** Antwort von `sameContent`: 0 heißt, der Inhalt steckt in der Basis (Squash-Merge). */
  same?: GitRun
}) {
  const cli = fakeGitCli({
    version: VERSION,
    head: HEAD,
    listWorktrees: () => listing([{ path: WORKTREE, branch: BRANCH, head: answers.head() }]),
    status: CLEAN,
    countCommits: (_repo, base, branch) => (base === 'main' && branch === BRANCH ? answers.ahead() : answers.behind()),
    committedPaths: gitOutput('src/a.ts\0'),
    sameContent: answers.same ?? gitOutput('', 1)
  })
  const scopes = createConnectionScopes(vi.fn())
  const worktrees = createWorktrees({
    cli,
    files: folders('/repo', WORKTREE),
    platform: 'posix',
    log: { error: vi.fn() },
    worktreeProfile: jsonWorktrees({ read: () => undefined, setKey: vi.fn(), update: vi.fn() } as unknown as AppData),
    rootsChanged: vi.fn()
  })
  const window = page(1)
  worktrees.show('/repo', window, scopes.scopeOf)
  const behindCalls = () =>
    cli.calls.filter(({ command, args }) => command === 'countCommits' && args[1] === BRANCH).length
  return {
    cli,
    worktrees,
    view: () => worktrees.viewsOf('/repo')[0],
    behindCalls,
    close: () => scopes.endScopeOf(window)
  }
}

describe('„n Commits zurück“ im Beobachter (worktree-management/24, Notiz G08)', () => {
  it('zählt die Commits der Basis, die dem Branch fehlen, mit `rev-list --count <branch>..<basis>`', async () => {
    const { cli, view, close } = watched({
      head: () => 'aaaa',
      ahead: () => gitOutput('3\n'),
      behind: () => gitOutput('4\n')
    })
    await vi.waitFor(() => expect(view()?.behind).toBe(4))
    expect(view()?.state).toEqual({ kind: 'ahead', commits: 3 })
    expect(cli.calls.filter(({ command }) => command === 'countCommits').map(({ args }) => args)).toContainEqual([
      '/repo',
      BRANCH,
      'main'
    ])
    close()
  })

  it('ohne neue Commits der Basis kein `behind`', async () => {
    const { view, behindCalls, close } = watched({
      head: () => 'aaaa',
      ahead: () => gitOutput('0\n'),
      behind: () => gitOutput('0\n')
    })
    await vi.waitFor(() => expect(view()?.state).toEqual({ kind: 'clean' }))
    await vi.waitFor(() => expect(behindCalls()).toBe(1))
    expect(view()).not.toHaveProperty('behind')
    close()
  })

  it('zählt nur neu, wenn sich ein Commit bewegt hat', async () => {
    let head = 'aaaa'
    let behind = gitOutput('1\n')
    const { worktrees, view, behindCalls, close } = watched({
      head: () => head,
      ahead: () => gitOutput('2\n'),
      behind: () => behind
    })
    await vi.waitFor(() => expect(view()?.behind).toBe(1))
    worktrees.sessionsChanged('/repo')
    await settle(20)
    expect(behindCalls()).toBe(1)
    head = 'bbbb'
    behind = gitOutput('5\n')
    worktrees.sessionsChanged('/repo')
    await vi.waitFor(() => expect(view()?.behind).toBe(5))
    expect(behindCalls()).toBe(2)
    close()
  })

  it('sagt Git nichts Lesbares, fehlt `behind` still; der Zustand bleibt, und der nächste Blick fragt neu', async () => {
    let behind = gitOutput('', 128)
    const { worktrees, view, behindCalls, close } = watched({
      head: () => 'aaaa',
      ahead: () => gitOutput('2\n'),
      behind: () => behind
    })
    await vi.waitFor(() => expect(view()?.state).toEqual({ kind: 'ahead', commits: 2 }))
    expect(view()).not.toHaveProperty('behind')
    behind = gitOutput('3\n')
    worktrees.sessionsChanged('/repo')
    await vi.waitFor(() => expect(view()?.behind).toBe(3))
    expect(behindCalls()).toBe(2)
    close()
  })

  it('bei „zusammengeführt (Squash)“ nicht gezählt: Die Basis ist dann immer neuer', async () => {
    const { view, behindCalls, close } = watched({
      head: () => 'aaaa',
      ahead: () => gitOutput('2\n'),
      behind: () => gitOutput('7\n'),
      same: gitOutput('', 0)
    })
    await vi.waitFor(() => expect(view()?.state).toEqual({ kind: 'merged', squash: true }))
    await settle(20)
    expect(behindCalls()).toBe(0)
    expect(view()).not.toHaveProperty('behind')
    close()
  })
})
