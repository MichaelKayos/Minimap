import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { describe, expect, it, vi } from 'vitest'
import { createWorktrees } from '@src/main/git/worktree-watch'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import { APP_FILES, type AppData } from '@src/main/ports/app-data'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { CLEAN, folders, HEAD, listing, VERSION } from './worktree-watch-fakes'
import { fakePage } from '@tests/fakes/connection'

const WORKTREE = '/repo.worktrees/a-01'
const BRANCH = 'minimap/a/01-eins'

const page = (id: number) => ({ ...fakePage(id), isClosed: () => false, send: vi.fn() }) as unknown as Page

/** Der Beobachter mit einem Worktree, dessen Vorbereitung laut Gedächtnis nicht bis zum Ende lief. */
function watched(existing: string[] = ['/repo', WORKTREE]) {
  const cli = fakeGitCli({
    version: VERSION,
    head: HEAD,
    listWorktrees: () => listing([{ path: WORKTREE, branch: BRANCH }]),
    status: CLEAN,
    countCommits: gitOutput('0\n'),
    sameContent: gitOutput('', 1)
  })
  const stored = { '/repo': { [WORKTREE]: { prepared: false } } }
  const appData = {
    read: (file: string) => ({ ok: true, value: file === APP_FILES.worktrees ? stored : undefined }),
    setKey: vi.fn(() => ({ ok: true })),
    update: vi.fn(() => ({ ok: true }))
  } as unknown as AppData
  const scopes = createConnectionScopes(vi.fn())
  const worktrees = createWorktrees({
    cli,
    files: folders(...existing),
    platform: 'posix',
    log: { error: vi.fn() },
    worktreeProfile: jsonWorktrees(appData),
    rootsChanged: vi.fn()
  })
  const window = page(1)
  worktrees.show('/repo', window, scopes.scopeOf)
  return { worktrees, view: () => worktrees.viewsOf('/repo')[0], close: () => scopes.endScopeOf(window) }
}

describe('„nicht vorbereitet“ im Beobachter (worktree-management/20)', () => {
  it('meldet `unprepared`, wenn die Vorbereitung des letzten Starts nicht bis zum Ende lief', async () => {
    const { view, close } = watched()
    await vi.waitFor(() => expect(view()?.state).toEqual({ kind: 'clean' }))
    expect(view()?.unprepared).toBe(true)
    close()
  })

  it('nach `markPrepared(true)` sieht er gleich nach, und der Zustand ist weg', async () => {
    const { worktrees, view, close } = watched()
    await vi.waitFor(() => expect(view()?.unprepared).toBe(true))
    worktrees.markPrepared('/repo', WORKTREE, true)
    await vi.waitFor(() => expect(view()).not.toHaveProperty('unprepared'), { timeout: 2_000 })
    close()
  })

  it('fehlt der Ordner, nennt er nur „fehlt“, nicht „nicht vorbereitet“', async () => {
    const { view, close } = watched(['/repo'])
    await vi.waitFor(() => expect(view()?.state).toEqual({ kind: 'missing' }))
    expect(view()).not.toHaveProperty('unprepared')
    close()
  })
})
