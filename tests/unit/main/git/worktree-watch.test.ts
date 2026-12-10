import { afterEach, describe, expect, it, vi } from 'vitest'
import { createWorktrees, watchWorktrees } from '../../../../src/main/git/worktree-watch'
import { createWindowScopes } from '../../../../src/main/page/window-scope'
import type { Page } from '../../../../src/main/ports/page'
import { createWorktreeMemory } from '../../../../src/main/git/worktree-memory'
import type { AppData } from '../../../../src/main/ports/app-data'
import type { WorktreeFiles } from '../../../../src/main/ports/git-files'
import type { GitRun } from '../../../../src/main/ports/git-cli'
import type { WorktreeSupport, WorktreeView } from '../../../../src/shared/git/worktrees'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { fakeWorktreeFiles } from '../../../fakes/worktree-files'

const VERSION = gitOutput('git version 2.48.1.windows.1\n')
const HEAD = gitOutput('d7d5b1d2bdd3804e9bdae2c103695137a670671a\n')
const MAIN_HEAD = 'd7d5b1d2bdd3804e9bdae2c103695137a670671a'
/** Die Uhr der Tests: So sieht Minimap jeden neuen Worktree zuerst. */
const SEEN = 1_000
const CLEAN = gitOutput('# branch.oid abc\0# branch.head x\0')
const DIRTY = gitOutput('# branch.oid abc\0# branch.head x\0? neu.txt\0')

/** `git worktree list --porcelain` für den Hauptordner `/repo` und seine Worktrees. */
function listing(
  worktrees: { path: string; branch?: string; head?: string; locked?: boolean }[],
  main = '/repo'
): GitRun {
  const block = (path: string, branch: string | undefined, head = MAIN_HEAD, locked = false) =>
    `worktree ${path}\nHEAD ${head}\n${branch ? `branch refs/heads/${branch}` : 'detached'}\n` +
    (locked ? 'locked\n' : '')
  return gitOutput(
    [block(main, 'main'), ...worktrees.map((wt) => block(wt.path, wt.branch, wt.head, wt.locked))].join('\n') + '\n'
  )
}

/** Die Ordner, die es gibt; `links` nennt echte Pfade hinter Verknüpfungen. */
const folders = (...paths: string[]) => fakeWorktreeFiles(paths)

function memoryData(stored: unknown = undefined) {
  const setKey = vi.fn()
  const appData = { read: () => stored, setKey, update: vi.fn() } as unknown as AppData
  return { memory: createWorktreeMemory(appData, { error: vi.fn() }, 'posix'), setKey }
}

let close: (() => void) | undefined
afterEach(() => close?.())

/** Startet den Beobachter und wartet auf die erste Meldung. */
async function firstShown(options: {
  cli: ReturnType<typeof fakeGitCli>
  files: WorktreeFiles
  memory?: ReturnType<typeof memoryData>['memory']
  environment?: string
  times?: { checkMs: number; recheckMs: number }
}) {
  const shown: WorktreeView[][] = []
  const supports: WorktreeSupport[] = []
  const roots: string[][] = []
  const log = { error: vi.fn() }
  const watch = watchWorktrees(
    options.environment ?? '/repo',
    (worktrees, support) => {
      shown.push(worktrees)
      supports.push(support)
    },
    (paths) => roots.push(paths),
    { cli: options.cli, files: options.files, platform: 'posix', log, now: () => SEEN },
    options.memory ?? memoryData().memory,
    options.times ?? { checkMs: 60_000, recheckMs: 60_000 }
  )
  close = () => watch.close()
  await vi.waitFor(() => expect(shown.length).toBeGreaterThan(0))
  return { shown, supports, roots, log, first: shown[0]! }
}

const commands = (cli: ReturnType<typeof fakeGitCli>, command: string) =>
  cli.calls.filter((call) => call.command === command).length

const settle = (ms = 0) => new Promise((resolve) => setTimeout(resolve, ms))

describe('watchWorktrees', () => {
  it('ohne Git eine leere Liste, ohne Worktree-Befehl', async () => {
    const cli = fakeGitCli()
    const { first, roots, supports } = await firstShown({ cli, files: folders('/repo') })
    expect(first).toEqual([])
    expect(supports).toEqual(['none'])
    expect(roots).toEqual([[]])
    expect(cli.calls.map(({ command }) => command)).toEqual(['head'])
  })

  it('fehlt der Hauptordner, startet kein git', async () => {
    const cli = fakeGitCli({ version: VERSION, head: HEAD })
    const { first } = await firstShown({ cli, files: folders() })
    expect(first).toEqual([])
    expect(cli.calls).toEqual([])
  })

  it('in einem Unterordner oder Worktree des Repos keine Worktrees', async () => {
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([{ path: '/repo.worktrees/a', branch: 'minimap/a' }], '/elsewhere')
    })
    const { first, roots, supports } = await firstShown({ cli, files: folders('/repo', '/repo.worktrees/a') })
    expect(first).toEqual([])
    expect(supports).toEqual(['none'])
    expect(roots).toEqual([[]])
  })

  it('Zustand für jeden Worktree, Besitzer aus dem Branch, Basis, „fehlt“ aus dem Ordner (09)', async () => {
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([
        { path: '/repo.worktrees/board-12', branch: 'minimap/board/12-karte', head: 'b'.repeat(40) },
        { path: '/repo.worktrees/idle', branch: 'minimap/session-7f3a' },
        { path: '/repo.worktrees/gone', branch: 'minimap/gone/feature' }
      ]),
      status: (folder) => (folder === '/repo.worktrees/board-12' ? DIRTY : CLEAN),
      countCommits: (_repo, _base, branch) => gitOutput(branch === 'minimap/board/12-karte' ? '2\n' : '0\n')
    })
    const { first, roots, supports } = await firstShown({
      cli,
      files: folders('/repo', '/repo.worktrees/board-12', '/repo.worktrees/idle')
    })
    expect(roots[0]).toEqual(['/repo.worktrees/board-12', '/repo.worktrees/idle', '/repo.worktrees/gone'])
    expect(supports).toEqual(['git'])
    expect(first).toEqual([
      {
        path: '/repo.worktrees/board-12',
        branch: 'minimap/board/12-karte',
        base: 'main',
        owner: { kind: 'ticket', feature: 'board', number: '12' },
        state: { kind: 'dirty' },
        since: SEEN
      },
      {
        path: '/repo.worktrees/idle',
        branch: 'minimap/session-7f3a',
        base: 'main',
        owner: { kind: 'none' },
        state: { kind: 'clean' },
        since: SEEN
      },
      {
        path: '/repo.worktrees/gone',
        branch: 'minimap/gone/feature',
        base: 'main',
        owner: { kind: 'feature', feature: 'gone' },
        state: { kind: 'missing' },
        since: SEEN
      }
    ])
    // Kein git im fehlenden Ordner.
    expect(cli.statusCalls).toEqual(['/repo.worktrees/board-12', '/repo.worktrees/idle'])
    expect(cli.calls.filter(({ command }) => command === 'countCommits')).toEqual([
      { command: 'countCommits', args: ['/repo', 'main', 'minimap/board/12-karte'] },
      { command: 'countCommits', args: ['/repo', 'main', 'minimap/session-7f3a'] }
    ])
  })

  it('merkt sich, wann es einen Worktree zuerst sah; ein späterer Blick behält die Zeit', async () => {
    const { memory, setKey } = memoryData({ '/repo': { '/repo.worktrees/alt': { seen: 5 } } })
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([
        { path: '/repo.worktrees/alt', branch: 'minimap/alt' },
        { path: '/repo.worktrees/neu', branch: 'minimap/neu' }
      ])
    })
    const { first } = await firstShown({ cli, files: folders('/repo'), memory })
    expect(first.map(({ since }) => since)).toEqual([5, SEEN])
    expect(setKey).toHaveBeenCalledWith('worktrees.json', '/repo', {
      '/repo.worktrees/alt': { seen: 5 },
      '/repo.worktrees/neu': { seen: SEEN }
    })
  })

  it('sieht höchstens vier Worktrees zugleich an', async () => {
    let running = 0
    let most = 0
    const paths = Array.from({ length: 9 }, (_, at) => `/repo.worktrees/w${at}`)
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing(paths.map((path) => ({ path, branch: `minimap/${path.slice(-2)}` }))),
      countCommits: gitOutput('0\n')
    })
    const files = folders('/repo', ...paths)
    const counting: WorktreeFiles = {
      ...files,
      kind: async (entry) => {
        if (entry === '/repo') return files.kind(entry)
        most = Math.max(most, ++running)
        await settle(1)
        running -= 1
        return files.kind(entry)
      }
    }
    const { first } = await firstShown({ cli, files: counting })
    expect(first).toHaveLength(9)
    expect(most).toBe(4)
  })

  it('fehlt der Ordner eines fremd gesperrten Eintrags, sagt die Sicht das; eigene und offene nicht', async () => {
    const { memory } = memoryData({ '/repo': { '/repo.worktrees/eigen': { owner: { kind: 'none' } } } })
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([
        { path: '/repo.worktrees/fremd', branch: 'minimap/fremd', locked: true },
        { path: '/repo.worktrees/eigen', branch: 'minimap/eigen', locked: true },
        { path: '/repo.worktrees/offen', branch: 'minimap/offen' },
        { path: '/repo.worktrees/da', branch: 'minimap/da', locked: true }
      ]),
      status: () => CLEAN,
      countCommits: () => gitOutput('0\n')
    })
    const { first } = await firstShown({ cli, files: folders('/repo', '/repo.worktrees/da'), memory })
    expect(first.map(({ path, lockedByOther }) => [path, lockedByOther])).toEqual([
      ['/repo.worktrees/fremd', true],
      ['/repo.worktrees/eigen', undefined],
      ['/repo.worktrees/offen', undefined],
      ['/repo.worktrees/da', undefined]
    ])
  })

  it('der beim Anlegen gemerkte Besitzer gilt vor dem Branch mit Zusatz (worktree-management/04)', async () => {
    const { memory } = memoryData({
      '/repo': { '/repo.worktrees/board-2': { owner: { kind: 'feature', feature: 'board' }, base: 'main' } }
    })
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([{ path: '/repo.worktrees/board-2', branch: 'minimap/board-2' }])
    })
    const { first } = await firstShown({ cli, files: folders('/repo', '/repo.worktrees/board-2'), memory })
    expect(first[0]?.owner).toEqual({ kind: 'feature', feature: 'board' })
  })

  it('merkt sich Commits voraus; danach ohne Commits „zusammengeführt“', async () => {
    const { memory, setKey } = memoryData()
    const worktree = { path: '/repo.worktrees/a', branch: 'minimap/a' }
    const files = folders('/repo', '/repo.worktrees/a')
    const ahead = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([worktree]),
      status: CLEAN,
      countCommits: gitOutput('1\n')
    })
    const before = await firstShown({ cli: ahead, files, memory })
    expect(before.first[0]?.state).toEqual({ kind: 'ahead', commits: 1 })
    expect(setKey).toHaveBeenLastCalledWith('worktrees.json', '/repo', {
      '/repo.worktrees/a': { seen: SEEN, commitsOn: 'minimap/a' }
    })
    close?.()

    const merged = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([worktree]),
      status: CLEAN,
      countCommits: gitOutput('0\n')
    })
    const after = await firstShown({ cli: merged, files, memory })
    expect(after.first[0]?.state).toEqual({ kind: 'merged' })
    // Einmal „zuerst gesehen“, einmal „hatte Commits“; der zweite Blick schreibt nichts.
    expect(setKey).toHaveBeenCalledTimes(2)
  })

  it('ein frischer Branch ohne Commits ist sauber; ein Fehler von git ist kein Zustand', async () => {
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([
        { path: '/repo.worktrees/fresh', branch: 'minimap/fresh' },
        { path: '/repo.worktrees/broken', branch: 'minimap/broken' }
      ]),
      status: (folder) => (folder.endsWith('broken') ? gitOutput('', 128) : CLEAN),
      countCommits: gitOutput('0\n')
    })
    const { first } = await firstShown({
      cli,
      files: folders('/repo', '/repo.worktrees/fresh', '/repo.worktrees/broken')
    })
    expect(first.map(({ state }) => state)).toEqual([{ kind: 'clean' }, null])
  })

  it('scheitert `rev-list`, gibt es keinen Zustand, nie „sauber“, und beim nächsten Blick zählt es neu', async () => {
    let count: GitRun = gitOutput('', 128)
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([{ path: '/repo.worktrees/a', branch: 'minimap/a' }]),
      status: CLEAN,
      countCommits: () => count
    })
    const { first, shown } = await firstShown({
      cli,
      files: folders('/repo', '/repo.worktrees/a'),
      times: { checkMs: 5, recheckMs: 60_000 }
    })
    expect(first[0]?.state).toBeNull()
    count = gitOutput('3\n')
    await vi.waitFor(() => expect(shown.at(-1)?.[0]?.state).toEqual({ kind: 'ahead', commits: 3 }))
  })

  it('zählt nicht neu, solange sich weder Branch noch Basis bewegen; ein neuer Commit zählt neu', async () => {
    let head = 'b'.repeat(40)
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: () => listing([{ path: '/repo.worktrees/a', branch: 'minimap/a', head }]),
      status: CLEAN,
      countCommits: gitOutput('1\n')
    })
    await firstShown({
      cli,
      files: folders('/repo', '/repo.worktrees/a'),
      times: { checkMs: 5, recheckMs: 60_000 }
    })
    await vi.waitFor(() => expect(commands(cli, 'listWorktrees')).toBeGreaterThan(2))
    expect(commands(cli, 'countCommits')).toBe(1)
    head = 'c'.repeat(40)
    await vi.waitFor(() => expect(commands(cli, 'countCommits')).toBe(2))
  })

  it('ohne Branch im Hauptordner keine Basis: nur sauber oder ungespeichert, ohne `rev-list`', async () => {
    const block = (path: string, branch?: string) =>
      `worktree ${path}\nHEAD ${MAIN_HEAD}\n${branch ? `branch refs/heads/${branch}` : 'detached'}\n`
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: gitOutput([block('/repo'), block('/repo.worktrees/a', 'minimap/a')].join('\n') + '\n'),
      status: CLEAN
    })
    const { first } = await firstShown({
      cli,
      files: folders('/repo', '/repo.worktrees/a')
    })
    expect(first[0]?.state).toEqual({ kind: 'clean' })
    expect(commands(cli, 'countCommits')).toBe(0)
  })

  it('ist der Ordner nicht der Hauptordner, hört er nach dem ersten Blick auf', async () => {
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([{ path: '/repo', branch: 'minimap/a' }], '/main')
    })
    await firstShown({ cli, files: folders('/repo', '/main'), times: { checkMs: 5, recheckMs: 60_000 } })
    await settle(40)
    expect(commands(cli, 'listWorktrees')).toBe(1)
  })

  it('der Ordner über eine Verknüpfung zählt als Hauptordner', async () => {
    const files = folders('/repo', '/repo.worktrees/a')
    files.links['/link'] = '/repo'
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([{ path: '/repo.worktrees/a', branch: 'minimap/a' }])
    })
    const { first } = await firstShown({ cli, files, environment: '/link' })
    expect(first.map(({ path }) => path)).toEqual(['/repo.worktrees/a'])
  })

  it('taugt git nicht, sieht es selten wieder nach und beobachtet, sobald es taugt', async () => {
    let head: GitRun = { reason: 'missing' }
    const cli = fakeGitCli({
      version: VERSION,
      head: () => head,
      listWorktrees: listing([{ path: '/repo.worktrees/a', branch: 'minimap/a' }])
    })
    const { shown } = await firstShown({
      cli,
      files: folders('/repo', '/repo.worktrees/a'),
      times: { checkMs: 60_000, recheckMs: 10 }
    })
    expect(shown).toEqual([[]])
    await vi.waitFor(() => expect(commands(cli, 'head')).toBeGreaterThan(1))
    // Bleibt es ohne Git, kommt die leere Liste nicht noch einmal.
    expect(shown).toEqual([[]])
    head = HEAD
    await vi.waitFor(() => expect(shown.at(-1)?.map(({ path }) => path)).toEqual(['/repo.worktrees/a']))
  })

  it('ein Wurf beim Blick steht im Protokoll', async () => {
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([{ path: '/repo.worktrees/a', branch: 'minimap/a' }])
    })
    const files = folders('/repo', '/repo.worktrees/a')
    let calls = 0
    const throwing: WorktreeFiles = {
      ...files,
      kind: async (entry) => {
        if (entry === '/repo.worktrees/a' && ++calls === 1) throw new Error('kaputt')
        return files.kind(entry)
      }
    }
    const { log } = await firstShown({ cli, files: throwing, times: { checkMs: 5, recheckMs: 60_000 } })
    expect(log.error).toHaveBeenCalledWith('worktrees.look', expect.any(Error))
  })

  it('vergisst gemerkte Worktrees, die Git nicht mehr nennt', async () => {
    const { memory, setKey } = memoryData({ '/repo': { '/repo.worktrees/alt': { commitsOn: 'minimap/alt' } } })
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([{ path: '/repo.worktrees/a', branch: 'minimap/a' }])
    })
    await firstShown({ cli, files: folders('/repo', '/repo.worktrees/a'), memory })
    expect(setKey).toHaveBeenCalledWith('worktrees.json', '/repo', {})
  })
})

describe('createWorktrees', () => {
  /** Eine Seite, die mitschreibt, was sie bekommt. */
  const page = (id: number) => ({ id, isDestroyed: () => false, send: vi.fn() }) as unknown as Page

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
    const scopes = createWindowScopes(vi.fn())
    const worktrees = createWorktrees({
      cli,
      files: folders('/repo', '/other', '/repo.worktrees/a', '/repo.worktrees/b', '/other.worktrees/b'),
      platform: 'posix',
      log: { error: vi.fn() },
      appData: { read: () => undefined, setKey: vi.fn(), update: vi.fn() } as unknown as AppData,
      rootsChanged
    })
    return { listings, worktrees, rootsChanged, scopes }
  }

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
      appData: { read: () => undefined, setKey: vi.fn(), update: vi.fn() } as unknown as AppData,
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
      appData: {
        read: () => ({ '/repo': { '/repo.worktrees/a': { commitsOn: 'minimap/a' } } }),
        setKey: vi.fn(),
        update: vi.fn()
      } as unknown as AppData,
      rootsChanged
    })
    const idle = {
      sessions: { environmentSessions: async () => [] },
      terminals: { isStartingIn: () => false, isResuming: () => false }
    }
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
    const scopes = createWindowScopes(vi.fn())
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
      appData: { read: () => undefined, setKey: vi.fn(), update: vi.fn() } as unknown as AppData,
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
      appData: { read: () => undefined, setKey: vi.fn(), update: vi.fn() } as unknown as AppData,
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
    const scopes = createWindowScopes(vi.fn())
    const worktrees = createWorktrees({
      cli,
      files: folders('/repo', '/repo.worktrees/a'),
      platform: 'posix',
      log: { error: vi.fn() },
      appData: { read: () => undefined, setKey: vi.fn(), update: vi.fn() } as unknown as AppData,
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
    const scopes = createWindowScopes(vi.fn())
    const worktrees = createWorktrees({
      cli,
      files: folders('/repo', '/repo.worktrees/a', '/repo.worktrees/a-01'),
      platform: 'posix',
      log: { error: vi.fn() },
      appData: { read: () => undefined, setKey: vi.fn(), update: vi.fn() } as unknown as AppData,
      rootsChanged: vi.fn(),
      rootOf: async () => 'tickets'
    })
    const committedOf = (path: string) => worktrees.viewsOf('/repo').find((view) => view.path === path)?.committed
    const window = page(9)
    worktrees.show('/repo', window, scopes.scopeOf)
    await vi.waitFor(() => expect(committedOf('/repo.worktrees/a')).toEqual(['tickets/a/issues/04-x.md']))
    // Im Hauptordner, Basis vor dem Branch, nur der Ordner der Tickets seines Features.
    expect(cli.calls.filter(({ command }) => command === 'committedPaths').map(({ args }) => args)).toEqual([
      ['/repo', 'main', 'minimap/a/feature', 'tickets/a/issues/']
    ])
    expect(committedOf('/repo.worktrees/a-01')).toEqual([])
    // Ohne neuen Commit kein neuer Aufruf.
    worktrees.sessionsChanged('/repo')
    await settle(20)
    expect(commands(cli, 'committedPaths')).toBe(1)
    // Sagt Git nichts Lesbares, gilt der letzte Stand.
    head = 'bbbb'
    diff = gitOutput('', 128)
    worktrees.sessionsChanged('/repo')
    await vi.waitFor(() => expect(commands(cli, 'committedPaths')).toBe(2))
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
})
