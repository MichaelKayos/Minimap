import { afterEach, describe, expect, it, vi } from 'vitest'
import { watchWorktrees } from '../../../../src/main/git/worktree-watch'
import { createWorktreeMemory } from '../../../../src/main/git/worktree-memory'
import type { AppData } from '../../../../src/main/ports/app-data'
import type { GitFiles } from '../../../../src/main/ports/git-files'
import type { GitRun } from '../../../../src/main/ports/git-cli'
import type { WorktreeView } from '../../../../src/shared/git/worktrees'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'

const VERSION = gitOutput('git version 2.48.1.windows.1\n')
const HEAD = gitOutput('d7d5b1d2bdd3804e9bdae2c103695137a670671a\n')
const MAIN_HEAD = 'd7d5b1d2bdd3804e9bdae2c103695137a670671a'
const CLEAN = gitOutput('# branch.oid abc\0# branch.head x\0')
const DIRTY = gitOutput('# branch.oid abc\0# branch.head x\0? neu.txt\0')

/** `git worktree list --porcelain` für den Hauptordner `/repo` und seine Worktrees. */
function listing(worktrees: { path: string; branch?: string; head?: string }[], main = '/repo'): GitRun {
  const block = (path: string, branch: string | undefined, head = MAIN_HEAD) =>
    `worktree ${path}\nHEAD ${head}\n${branch ? `branch refs/heads/${branch}` : 'detached'}\n`
  return gitOutput(
    [block(main, 'main'), ...worktrees.map((wt) => block(wt.path, wt.branch, wt.head))].join('\n') + '\n'
  )
}

function folders(...paths: string[]): GitFiles {
  return {
    kind: async (entry) => (paths.includes(entry) ? 'directory' : undefined),
    readText: async () => undefined
  }
}

function memoryData(stored: unknown = undefined) {
  const setKey = vi.fn()
  const appData = { read: () => stored, setKey, update: vi.fn() } as unknown as AppData
  return { memory: createWorktreeMemory(appData, { error: vi.fn() }), setKey }
}

let close: (() => void) | undefined
afterEach(() => close?.())

/** Startet den Beobachter und wartet auf die erste Meldung. */
async function firstShown(options: {
  cli: ReturnType<typeof fakeGitCli>
  files: GitFiles
  cwds?: string[]
  memory?: ReturnType<typeof memoryData>['memory']
}) {
  const shown: WorktreeView[][] = []
  const roots: string[][] = []
  const watch = watchWorktrees(
    '/repo',
    (worktrees) => shown.push(worktrees),
    (paths) => roots.push(paths),
    {
      cli: options.cli,
      files: options.files,
      platform: 'posix',
      sessionCwdsOf: async () => options.cwds ?? []
    },
    options.memory ?? memoryData().memory,
    60_000
  )
  close = () => watch.close()
  await vi.waitFor(() => expect(shown.length).toBeGreaterThan(0))
  return { shown, roots, first: shown[0]! }
}

describe('watchWorktrees', () => {
  it('ohne Git eine leere Liste, ohne Worktree-Befehl', async () => {
    const cli = fakeGitCli()
    const { first, roots } = await firstShown({ cli, files: folders('/repo') })
    expect(first).toEqual([])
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
    const { first, roots } = await firstShown({ cli, files: folders('/repo', '/repo.worktrees/a') })
    expect(first).toEqual([])
    expect(roots).toEqual([[]])
  })

  it('Zustand nur für Worktrees mit Session, Besitzer aus dem Branch, „fehlt“ aus dem Ordner', async () => {
    const cli = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([
        { path: '/repo.worktrees/board-12', branch: 'minimap/board/12-karte', head: 'b'.repeat(40) },
        { path: '/repo.worktrees/idle', branch: 'minimap/session-7f3a' },
        { path: '/repo.worktrees/gone', branch: 'minimap/gone' }
      ]),
      status: (folder) => (folder === '/repo.worktrees/board-12' ? DIRTY : CLEAN),
      countCommits: gitOutput('2\n')
    })
    const { first, roots } = await firstShown({
      cli,
      files: folders('/repo', '/repo.worktrees/board-12', '/repo.worktrees/idle'),
      cwds: ['/repo/src', '/repo.worktrees/board-12/src']
    })
    expect(roots[0]).toEqual(['/repo.worktrees/board-12', '/repo.worktrees/idle', '/repo.worktrees/gone'])
    expect(first).toEqual([
      {
        path: '/repo.worktrees/board-12',
        branch: 'minimap/board/12-karte',
        owner: { kind: 'ticket', feature: 'board', number: '12' },
        state: { kind: 'dirty' }
      },
      { path: '/repo.worktrees/idle', branch: 'minimap/session-7f3a', owner: { kind: 'none' }, state: null },
      {
        path: '/repo.worktrees/gone',
        branch: 'minimap/gone',
        owner: { kind: 'feature', feature: 'gone' },
        state: { kind: 'missing' }
      }
    ])
    // Kein git im fehlenden Ordner und keines für den Worktree ohne Session.
    expect(cli.statusCalls).toEqual(['/repo.worktrees/board-12'])
    expect(cli.calls.filter(({ command }) => command === 'countCommits')).toEqual([
      { command: 'countCommits', args: ['/repo', 'main', 'minimap/board/12-karte'] }
    ])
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
    const before = await firstShown({ cli: ahead, files, cwds: ['/repo.worktrees/a'], memory })
    expect(before.first[0]?.state).toEqual({ kind: 'ahead', commits: 1 })
    expect(setKey).toHaveBeenCalledWith('worktrees.json', '/repo', { '/repo.worktrees/a': { hadCommits: true } })
    close?.()

    const merged = fakeGitCli({
      version: VERSION,
      head: HEAD,
      listWorktrees: listing([worktree]),
      status: CLEAN,
      countCommits: gitOutput('0\n')
    })
    const after = await firstShown({ cli: merged, files, cwds: ['/repo.worktrees/a'], memory })
    expect(after.first[0]?.state).toEqual({ kind: 'merged' })
    expect(setKey).toHaveBeenCalledTimes(1)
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
      files: folders('/repo', '/repo.worktrees/fresh', '/repo.worktrees/broken'),
      cwds: ['/repo.worktrees/fresh', '/repo.worktrees/broken']
    })
    expect(first.map(({ state }) => state)).toEqual([{ kind: 'clean' }, null])
  })
})
