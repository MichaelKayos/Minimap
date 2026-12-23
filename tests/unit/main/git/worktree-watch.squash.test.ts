import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { describe, expect, it, vi } from 'vitest'
import { createWorktrees } from '@src/main/git/worktree-watch'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { AppData } from '@src/main/ports/app-data'
import type { GitRun } from '@src/main/ports/git-cli'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { CLEAN, commands, folders, HEAD, listing, settle, VERSION } from './worktree-watch-fakes'
import { fakePage } from '@tests/fakes/connection'

const WORKTREE = '/repo.worktrees/a-01'

describe('Zustand „zusammengeführt (Squash)“ im Beobachter (worktree-management/17, Q37)', () => {
  const page = (id: number) => ({ ...fakePage(id), isClosed: () => false, send: vi.fn() }) as unknown as Page

  it('vergleicht nur bei Commits voraus und nur, wenn sich ein Commit bewegt hat', async () => {
    let head = 'aaaa'
    let same: GitRun = gitOutput('', 1)
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: () => listing([{ path: WORKTREE, branch: 'minimap/a/01-eins', head }]),
      status: CLEAN,
      countCommits: gitOutput('2\n'),
      committedPaths: gitOutput('src/a.ts\0src/b.ts\0'),
      sameContent: () => same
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
    const stateOf = () => worktrees.viewsOf('/repo')[0]?.state
    const window = page(1)
    worktrees.show('/repo', window, scopes.scopeOf)
    await vi.waitFor(() => expect(stateOf()).toEqual({ kind: 'ahead', commits: 2 }))
    expect(cli.calls.find(({ command }) => command === 'sameContent')?.args).toEqual([
      '/repo',
      'main',
      'minimap/a/01-eins',
      ['src/a.ts', 'src/b.ts']
    ])
    // Ohne neuen Commit kein neuer Vergleich.
    worktrees.sessionsChanged('/repo')
    await settle(20)
    expect(commands(cli, 'sameContent')).toBe(1)
    // Ein neuer Commit, dessen Inhalt jetzt in der Basis steckt.
    head = 'bbbb'
    same = gitOutput('', 0)
    worktrees.sessionsChanged('/repo')
    await vi.waitFor(() => expect(stateOf()).toEqual({ kind: 'merged', squash: true }))
    expect(commands(cli, 'sameContent')).toBe(2)
    scopes.endScopeOf(window)
  })

  it('ohne geänderte Datei kein Vergleich: bleibt voraus', async () => {
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([{ path: WORKTREE, branch: 'minimap/a/01-eins' }]),
      status: CLEAN,
      countCommits: gitOutput('1\n'),
      committedPaths: gitOutput(''),
      sameContent: gitOutput('', 0)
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
    const window = page(2)
    worktrees.show('/repo', window, scopes.scopeOf)
    await vi.waitFor(() => expect(worktrees.viewsOf('/repo')[0]?.state).toEqual({ kind: 'ahead', commits: 1 }))
    expect(commands(cli, 'sameContent')).toBe(0)
    scopes.endScopeOf(window)
  })
})
