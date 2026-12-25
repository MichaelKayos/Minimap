import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { watchWorktrees } from '@src/main/git/worktree-watch'
import { createWorktreeMemory } from '@src/main/git/worktree-memory'
import type { WorktreeFiles } from '@src/main/ports/git-files'
import type { GitRun } from '@src/main/ports/git-cli'
import type { WorktreeSupport, WorktreeView } from '@src/shared/git/worktrees'
import { fakeAppData } from '../../../fakes/app-data'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { CLEAN, commands, folders, HEAD, listing, MAIN_HEAD, settle, VERSION } from './worktree-watch-fakes'

/** Die Uhr der Tests: So sieht Minimap jeden neuen Worktree zuerst. */
const SEEN = 1_000
const DIRTY = gitOutput('# branch.oid abc\0# branch.head x\0? neu.txt\0')

function memoryData(stored: unknown = undefined) {
  const setKey = vi.fn(() => ({ ok: true }) as const)
  const appData = fakeAppData({
    read: () => ({ ok: true, value: stored as Record<string, unknown> | undefined }),
    setKey
  })
  return { memory: createWorktreeMemory(jsonWorktrees(appData), { error: vi.fn() }, 'posix'), setKey }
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
        // „offene Änderungen“ verdeckt die Commits voraus nicht (worktree-management/28).
        state: { kind: 'dirty', commits: 2 },
        since: SEEN,
        // Der Commit kommt mit: Ein neuer Commit ist eine neue Meldung (worktree-management/16).
        head: 'b'.repeat(40)
      },
      {
        path: '/repo.worktrees/idle',
        branch: 'minimap/session-7f3a',
        base: 'main',
        owner: { kind: 'none' },
        state: { kind: 'clean' },
        since: SEEN,
        head: MAIN_HEAD
      },
      {
        path: '/repo.worktrees/gone',
        branch: 'minimap/gone/feature',
        base: 'main',
        owner: { kind: 'feature', feature: 'gone' },
        state: { kind: 'missing' },
        since: SEEN,
        head: MAIN_HEAD
      }
    ])
    // Kein git im fehlenden Ordner.
    expect(cli.statusCalls).toEqual(['/repo.worktrees/board-12', '/repo.worktrees/idle'])
    // Voraus und, in die andere Richtung, „n Commits zurück“ (worktree-management/24).
    const counted = cli.calls.filter(({ command }) => command === 'countCommits').map(({ args }) => args)
    expect(counted).toHaveLength(4)
    expect(counted).toEqual(
      expect.arrayContaining([
        ['/repo', 'main', 'minimap/board/12-karte'],
        ['/repo', 'main', 'minimap/session-7f3a'],
        ['/repo', 'minimap/board/12-karte', 'main'],
        ['/repo', 'minimap/session-7f3a', 'main']
      ])
    )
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

  it('einen fremd gesperrten Eintrag nennt die Sicht, mit und ohne Ordner; eigene und offene nicht', async () => {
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
      ['/repo.worktrees/da', true]
    ])
  })

  it('steht der Hauptordner nicht auf der gemerkten Basis, sagt die Sicht es mit seinem Branch (worktree-management/18, Q39)', async () => {
    const { memory } = memoryData({
      '/repo': {
        '/repo.worktrees/daneben': { owner: { kind: 'none' }, base: 'develop' },
        '/repo.worktrees/auf-basis': { owner: { kind: 'none' }, base: 'main' }
      }
    })
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([
        { path: '/repo.worktrees/daneben', branch: 'minimap/session-1' },
        { path: '/repo.worktrees/auf-basis', branch: 'minimap/session-2' }
      ]),
      status: CLEAN,
      countCommits: gitOutput('0\n')
    })
    const files = folders('/repo', '/repo.worktrees/daneben', '/repo.worktrees/auf-basis')
    const { first } = await firstShown({ cli, files, memory })
    expect(first.map(({ path, offBase }) => [path, offBase])).toEqual([
      ['/repo.worktrees/daneben', { mainBranch: 'main' }],
      ['/repo.worktrees/auf-basis', undefined]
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
    // Je einmal voraus und „n Commits zurück“ (worktree-management/24).
    expect(commands(cli, 'countCommits')).toBe(2)
    head = 'c'.repeat(40)
    await vi.waitFor(() => expect(commands(cli, 'countCommits')).toBe(4))
  })

  it('ohne Branch im Hauptordner keine Basis: nur sauber oder offene Änderungen, ohne `rev-list`', async () => {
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
