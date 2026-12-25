import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { describe, expect, it, vi } from 'vitest'
import { createWorktrees } from '@src/main/git/worktree-watch'
import { createConnectionScopes } from '@src/main/page/connection-scope'
import type { WindowConnection as Page } from '@src/main/ports/connection'
import type { GitRun } from '@src/main/ports/git-cli'
import { fakeAppData } from '../../../fakes/app-data'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { CLEAN, folders, HEAD, listing, settle, VERSION } from './worktree-watch-fakes'
import { fakePage } from '@tests/fakes/connection'

describe('createWorktrees', () => {
  /** Eine Seite, die mitschreibt, was sie bekommt. */
  const page = (id: number) => ({ ...fakePage(id), isClosed: () => false, send: vi.fn() }) as unknown as Page

  /** Je Umgebung ihre Worktrees; `/repo` und `/other` sind Hauptordner. */
  function world() {
    const listings: Record<string, GitRun> = {
      '/repo': listing([{ path: '/repo.worktrees/a', branch: 'minimap/a/feature' }]),
      '/other': listing([{ path: '/other.worktrees/b', branch: 'minimap/b' }], '/other')
    }
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: (folder) => listings[folder as string] ?? gitOutput('', 128)
    })
    const rootsChanged = vi.fn()
    const scopes = createConnectionScopes(vi.fn())
    const worktrees = createWorktrees({
      cli,
      files: folders('/repo', '/other', '/repo.worktrees/a', '/repo.worktrees/b', '/other.worktrees/b'),
      platform: 'posix',
      log: { error: vi.fn() },
      worktreeProfile: jsonWorktrees(fakeAppData()),
      rootsChanged
    })
    return { listings, worktrees, rootsChanged, scopes }
  }

  it('gibt nur die aufgelistete Datei bis zum letzten Fenster der Umgebung frei', async () => {
    const path = '/repo.worktrees/a'
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([{ path, branch: 'topic' }]),
      status: gitOutput('# branch.oid abc\0? neu.txt\0')
    })
    const readReviewFile = vi.fn(async () => ({ text: 'neu' }))
    const scopes = createConnectionScopes(vi.fn())
    const worktrees = createWorktrees({
      cli,
      files: { ...folders('/repo', path), readReviewFile },
      platform: 'posix',
      log: { error: vi.fn() },
      worktreeProfile: jsonWorktrees(fakeAppData()),
      rootsChanged: vi.fn()
    })
    const sender = page(20)
    const input = { path, file: 'neu.txt', source: 'open' as const }
    const unknown = { reason: 'unknown-worktree' }
    worktrees.show('/repo', sender, scopes.scopeOf)
    await vi.waitFor(() => expect(worktrees.rootsOf('/repo')).toEqual([path]))
    expect(await worktrees.reviewDiff('/repo', input)).toEqual(unknown)
    await worktrees.details('/repo', path)
    expect(await worktrees.reviewDiff('/other', input)).toEqual(unknown)
    expect(readReviewFile).not.toHaveBeenCalled()
    expect(await worktrees.reviewDiff('/repo', input)).toHaveProperty('hunks.0.lines.0.text', 'neu')
    expect(await worktrees.reviewText('/repo', { ...input, file: 'other' })).toEqual({ reason: 'unreadable' })
    readReviewFile.mockClear()
    expect(await worktrees.reviewText('/repo', input)).toEqual({ text: 'neu' })
    scopes.endScopeOf(sender)
    expect(await worktrees.reviewDiff('/repo', input)).toEqual(unknown)
    expect(await worktrees.reviewText('/repo', input)).toEqual(unknown)
    expect(readReviewFile).toHaveBeenCalledTimes(1)
  })

  it('die Ordner einer Umgebung sind die aller ihrer Fenster; jede Änderung meldet rootsChanged', async () => {
    const { listings, worktrees, rootsChanged, scopes } = world()
    const first = page(1)
    worktrees.show('/repo', first, scopes.scopeOf)
    await vi.waitFor(() => expect(worktrees.rootsOf('/repo')).toEqual(['/repo.worktrees/a']))
    expect(rootsChanged).toHaveBeenCalledTimes(1)
    listings['/repo'] = listing([
      { path: '/repo.worktrees/a', branch: 'minimap/a' },
      { path: '/repo.worktrees/b', branch: 'minimap/b' }
    ])
    const second = page(2)
    worktrees.show('/repo', second, scopes.scopeOf)
    await vi.waitFor(() => expect(worktrees.rootsOf('/repo')).toEqual(['/repo.worktrees/a', '/repo.worktrees/b']))
    expect(rootsChanged).toHaveBeenCalledTimes(2)
    expect(worktrees.rootsOf('/other')).toEqual([])
    // Das zweite Fenster geht: Es bleiben die Ordner des ersten.
    scopes.endScopeOf(second)
    expect(worktrees.rootsOf('/repo')).toEqual(['/repo.worktrees/a'])
    expect(rootsChanged).toHaveBeenCalledTimes(3)
    scopes.endScopeOf(first)
    expect(worktrees.rootsOf('/repo')).toEqual([])
  })

  it('wechselt ein Fenster die Umgebung, gibt es die Ordner der alten frei', async () => {
    const { worktrees, scopes } = world()
    const window = page(3)
    worktrees.show('/repo', window, scopes.scopeOf)
    await vi.waitFor(() => expect(worktrees.rootsOf('/repo')).toEqual(['/repo.worktrees/a']))
    worktrees.show('/other', window, scopes.scopeOf)
    expect(worktrees.rootsOf('/repo')).toEqual([])
    await vi.waitFor(() => expect(worktrees.rootsOf('/other')).toEqual(['/other.worktrees/b']))
    scopes.endScopeOf(window)
  })

  it('ein gerade angelegter Worktree gehört sofort zur Umgebung, nicht erst nach dem nächsten Blick (worktree-management/04)', async () => {
    const rootsChanged = vi.fn()
    const worktrees = createWorktrees({
      cli: fakeGitCli({
        version: VERSION,
        head: HEAD,
        listBranches: gitOutput('refs/heads/main\n'),
        listWorktrees: listing([]),
        status: CLEAN,
        addWorktree: gitOutput('')
      }),
      files: folders('/repo'),
      platform: 'posix',
      log: { error: vi.fn() },
      worktreeProfile: jsonWorktrees(fakeAppData()),
      rootsChanged
    })
    expect(await worktrees.create('/repo', { kind: 'new', base: 'main', short: '7f3a' })).toEqual({
      path: '/repo.worktrees/session-7f3a',
      branch: 'minimap/session-7f3a',
      base: 'main'
    })
    // Kein Fenster hat nachgesehen: Ein zweiter Start findet den Ordner trotzdem.
    expect(worktrees.rootsOf('/repo')).toEqual(['/repo.worktrees/session-7f3a'])
    expect(rootsChanged).toHaveBeenCalledTimes(1)
  })

  it('nach dem Aufräumen sind die Sessions neu zuzuordnen, der entfernte Worktree bleibt gemerkt (worktree-management/11)', async () => {
    const rootsChanged = vi.fn()
    const worktrees = createWorktrees({
      cli: fakeGitCli({
        listWorktrees: listing([{ path: '/repo.worktrees/a', branch: 'minimap/a' }]),
        status: CLEAN,
        countCommits: gitOutput('0\n'),
        isMerged: gitOutput(''),
        removeWorktree: gitOutput(''),
        deleteBranch: gitOutput('')
      }),
      files: folders('/repo', '/repo.worktrees/a'),
      platform: 'posix',
      log: { error: vi.fn() },
      worktreeProfile: jsonWorktrees(
        fakeAppData({
          read: () => ({ ok: true, value: { '/repo': { '/repo.worktrees/a': { commitsOn: 'minimap/a' } } } })
        })
      ),
      rootsChanged
    })
    const idle = {
      sessions: { environmentSessions: async () => [] },
      terminals: { isStartingIn: () => false, isResuming: () => false, shellFolders: () => [] as string[] },
      end: async () => 'ended' as const
    }
    // Eine offene Shell im Worktree: Er läuft, nichts wird entfernt (worktree-management/22).
    const shellOpen = { ...idle, terminals: { ...idle.terminals, shellFolders: () => ['/repo.worktrees/a'] } }
    expect(await worktrees.cleanUp('/repo', '/repo.worktrees/a', shellOpen)).toEqual({ ok: false, reason: 'running' })
    expect(rootsChanged).not.toHaveBeenCalled()
    expect(await worktrees.cleanUp('/repo', '/repo.worktrees/a', idle)).toEqual({ ok: true })
    expect(worktrees.removedOf('/repo')).toEqual(['/repo.worktrees/a'])
    expect(rootsChanged).toHaveBeenCalledTimes(1)
  })

  it('gleiche Ordner melden nichts', async () => {
    const { worktrees, rootsChanged, scopes } = world()
    const one = page(4)
    const two = page(5)
    worktrees.show('/repo', one, scopes.scopeOf)
    await vi.waitFor(() => expect(rootsChanged).toHaveBeenCalledTimes(1))
    worktrees.show('/repo', two, scopes.scopeOf)
    await vi.waitFor(() => expect((two as unknown as { send: ReturnType<typeof vi.fn> }).send).toHaveBeenCalled())
    expect(rootsChanged).toHaveBeenCalledTimes(1)
    scopes.endScopeOf(one)
    scopes.endScopeOf(two)
  })

  it('ändern sich die Sessions, sieht er gleich nach, nicht erst im nächsten Abstand', async () => {
    let worktreeList = listing([{ path: '/repo.worktrees/a', branch: 'minimap/a' }])
    const scopes = createConnectionScopes(vi.fn())
    const window = page(6)
    const worktrees = createWorktrees({
      cli: fakeGitCli({
        version: VERSION,
        head: HEAD,
        listWorktrees: () => worktreeList,
        status: CLEAN,
        countCommits: gitOutput('2\n')
      }),
      files: folders('/repo', '/repo.worktrees/a', '/repo.worktrees/b'),
      platform: 'posix',
      log: { error: vi.fn() },
      worktreeProfile: jsonWorktrees(fakeAppData()),
      rootsChanged: vi.fn()
    })
    const send = (window as unknown as { send: ReturnType<typeof vi.fn> }).send
    const lastList = () => send.mock.calls.findLast(([channel]) => channel === 'git.worktrees')?.[1]
    worktrees.show('/repo', window, scopes.scopeOf)
    await vi.waitFor(() =>
      expect(lastList()).toEqual([expect.objectContaining({ state: { kind: 'ahead', commits: 2 } })])
    )
    // Vor der Liste: Worktrees gehen mit Git.
    expect(send).toHaveBeenCalledWith('git.worktree-support', 'git')
    worktreeList = listing([
      { path: '/repo.worktrees/a', branch: 'minimap/a' },
      { path: '/repo.worktrees/b', branch: 'minimap/b' }
    ])
    worktrees.sessionsChanged('/repo')
    await vi.waitFor(() => expect(lastList()).toHaveLength(2))
    scopes.endScopeOf(window)
  })

  it('hält die zuletzt gemeldeten Worktrees je Umgebung für das Board und meldet jede Änderung (worktree-management/12)', async () => {
    const { worktrees, scopes } = world()
    const heard: string[] = []
    const listener = worktrees.onViewsChanged((environmentPath) => heard.push(environmentPath))
    const window = page(7)
    worktrees.show('/repo', window, scopes.scopeOf)
    await vi.waitFor(() => expect(worktrees.viewsOf('/repo').map(({ path }) => path)).toEqual(['/repo.worktrees/a']))
    expect(worktrees.viewsOf('/repo')[0]?.owner).toEqual({ kind: 'feature', feature: 'a' })
    expect(worktrees.viewsOf('/other')).toEqual([])
    expect(heard).toEqual(['/repo'])
    // Ohne Fenster kennt die App keine Worktrees mehr: Das Board liest nur den Hauptordner.
    scopes.endScopeOf(window)
    expect(worktrees.viewsOf('/repo')).toEqual([])
    expect(heard).toEqual(['/repo', '/repo'])
    listener.dispose()
  })

  it('kennt ohne await den Ordner neuer Worktrees nach dem Ort, den der Dialog zuletzt las (worktree-management/05)', async () => {
    const worktrees = createWorktrees({
      cli: fakeGitCli({ version: VERSION, head: HEAD, listWorktrees: () => listing([]) }),
      files: folders('/repo'),
      platform: 'posix',
      log: { error: vi.fn() },
      worktreeProfile: jsonWorktrees(fakeAppData()),
      rootsChanged: vi.fn(),
      locationOf: async () => '/ssd/wt'
    })
    // Vor dem ersten Lesen gilt der Ort ab Werk.
    expect(worktrees.locationFolderOf('/repo')).toBe('/repo.worktrees')
    await worktrees.form('/repo', {})
    expect(worktrees.locationFolderOf('/repo')).toBe('/ssd/wt')
    expect(worktrees.locationFolderOf('/other')).toBe('/other.worktrees')
  })

  it('hält für das Board die Pfade aus `git status` je Worktree; scheitert status, gilt der letzte Stand (worktree-management/12)', async () => {
    let status: GitRun = gitOutput(
      '# branch.oid abc\0# branch.head x\u00001 .M N... 100644 100644 100644 a b .scratch/a/issues/04-x.md\0'
    )
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([{ path: '/repo.worktrees/a', branch: 'minimap/a/feature' }]),
      status: (folder) => (folder === '/repo.worktrees/a' ? status : CLEAN)
    })
    const scopes = createConnectionScopes(vi.fn())
    const worktrees = createWorktrees({
      cli,
      files: folders('/repo', '/repo.worktrees/a'),
      platform: 'posix',
      log: { error: vi.fn() },
      worktreeProfile: jsonWorktrees(fakeAppData()),
      rootsChanged: vi.fn()
    })
    const heard: string[] = []
    worktrees.onViewsChanged((environmentPath) => heard.push(environmentPath))
    const window = page(8)
    worktrees.show('/repo', window, scopes.scopeOf)
    await vi.waitFor(() => expect(worktrees.viewsOf('/repo')[0]?.changed).toEqual(['.scratch/a/issues/04-x.md']))
    // Was die Seite bekommt, bleibt ohne die Pfade.
    const send = (window as unknown as { send: ReturnType<typeof vi.fn> }).send
    const sent = send.mock.calls.findLast(([channel]) => channel === 'git.worktrees')?.[1] as object[]
    expect(sent[0]).not.toHaveProperty('changed')
    // Ändern sich nur die Pfade, erfährt es das Board trotzdem.
    const before = heard.length
    status = gitOutput(
      '# branch.oid abc\0# branch.head x\u00001 .M N... 100644 100644 100644 a b .scratch/a/issues/05-y.md\0'
    )
    worktrees.sessionsChanged('/repo')
    await vi.waitFor(() => expect(worktrees.viewsOf('/repo')[0]?.changed).toEqual(['.scratch/a/issues/05-y.md']))
    expect(heard.length).toBeGreaterThan(before)
    // Sagt Git nichts Lesbares, springt die Karte nicht auf den Hauptordner zurück.
    status = { reason: 'timeout' }
    worktrees.sessionsChanged('/repo')
    await vi.waitFor(() => expect(worktrees.viewsOf('/repo')[0]?.state).toBeNull())
    expect(worktrees.viewsOf('/repo')[0]?.changed).toEqual(['.scratch/a/issues/05-y.md'])
    scopes.endScopeOf(window)
  })

  it('hält für das Board die committeten Tickets des Features, nur bei Worktrees eines Features und nur, wenn sich ein Commit bewegt (worktree-management/12)', async () => {
    let head = 'aaaa'
    let diff: GitRun = gitOutput('tickets/a/issues/04-x.md\0')
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: () =>
        listing([
          { path: '/repo.worktrees/a', branch: 'minimap/a/feature', head },
          { path: '/repo.worktrees/a-01', branch: 'minimap/a/01-eins' }
        ]),
      status: CLEAN,
      countCommits: gitOutput('1\n'),
      committedPaths: () => diff
    })
    const scopes = createConnectionScopes(vi.fn())
    const worktrees = createWorktrees({
      cli,
      files: folders('/repo', '/repo.worktrees/a', '/repo.worktrees/a-01'),
      platform: 'posix',
      log: { error: vi.fn() },
      worktreeProfile: jsonWorktrees(fakeAppData()),
      rootsChanged: vi.fn(),
      rootOf: async () => 'tickets'
    })
    const committedOf = (path: string) => worktrees.viewsOf('/repo').find((view) => view.path === path)?.committed
    // Die Pfade über alles (`.`) fragt der Vergleich nach einem Squash-Merge (worktree-management/17), nicht das Board.
    const ticketCalls = () =>
      cli.calls.filter(({ command, args }) => command === 'committedPaths' && args[3] !== '.').map(({ args }) => args)
    const window = page(9)
    worktrees.show('/repo', window, scopes.scopeOf)
    await vi.waitFor(() => expect(committedOf('/repo.worktrees/a')).toEqual(['tickets/a/issues/04-x.md']))
    // Im Hauptordner, Basis vor dem Branch, nur der Ordner der Tickets seines Features.
    expect(ticketCalls()).toEqual([['/repo', 'main', 'minimap/a/feature', 'tickets/a/issues/']])
    expect(committedOf('/repo.worktrees/a-01')).toEqual([])
    // Ohne neuen Commit kein neuer Aufruf.
    worktrees.sessionsChanged('/repo')
    await settle(20)
    expect(ticketCalls()).toHaveLength(1)
    // Sagt Git nichts Lesbares, gilt der letzte Stand.
    head = 'bbbb'
    diff = gitOutput('', 128)
    worktrees.sessionsChanged('/repo')
    await vi.waitFor(() => expect(ticketCalls()).toHaveLength(2))
    expect(committedOf('/repo.worktrees/a')).toEqual(['tickets/a/issues/04-x.md'])
    // Ein neuer Commit: neu gefragt.
    head = 'cccc'
    diff = gitOutput('tickets/a/issues/04-x.md\0tickets/a/issues/05-y.md\0')
    worktrees.sessionsChanged('/repo')
    await vi.waitFor(() =>
      expect(committedOf('/repo.worktrees/a')).toEqual(['tickets/a/issues/04-x.md', 'tickets/a/issues/05-y.md'])
    )
    scopes.endScopeOf(window)
  })

  it('der Worktree eines Tickets gehört sofort zur Umgebung, auch bevor ein Beobachter ihn listet (always-on-agents/03)', async () => {
    const { worktrees, rootsChanged } = world()
    expect(worktrees.rootsOf('/repo')).toEqual([])
    // `/repo.worktrees/a` gehört dem Feature, nicht dem Ticket: keiner.
    expect(await worktrees.ticketWorktree('/repo', '.scratch/a/issues/12-karte.md')).toBeUndefined()
    expect(worktrees.rootsOf('/repo')).toEqual([])
    const { listings, worktrees: next, rootsChanged: changed } = world()
    listings['/repo'] = listing([{ path: '/repo.worktrees/a', branch: 'minimap/a/12-karte' }])
    expect(await next.ticketWorktree('/repo', '.scratch/a/issues/12-karte.md')).toBe('/repo.worktrees/a')
    expect(next.rootsOf('/repo')).toEqual(['/repo.worktrees/a'])
    expect(changed).toHaveBeenCalledTimes(1)
    // Ein zweites Fragen trägt ihn nicht doppelt ein.
    await next.ticketWorktree('/repo', '.scratch/a/issues/12-karte.md')
    expect(next.rootsOf('/repo')).toEqual(['/repo.worktrees/a'])
    expect(changed).toHaveBeenCalledTimes(1)
    expect(rootsChanged).not.toHaveBeenCalled()
  })
})
