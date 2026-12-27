import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { describe, expect, it, vi } from 'vitest'
import { cleanUpWorktree } from '@src/main/git/worktree-cleanup'
import { createWorktreeMemory } from '@src/main/git/worktree-memory'
import { removeWorktree } from '@src/main/git/worktree-remove'
import type { AppData } from '@src/main/ports/app-data'
import type { GitRun } from '@src/main/ports/git-cli'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { sid } from '@tests/fakes/session-id'
import { CLEAN, folders, listing, MAIN_HEAD } from './worktree-watch-fakes'

const WORKTREE = '/repo.worktrees/board-12'
const BRANCH = 'minimap/board/12-a'
const DIRTY = gitOutput('# branch.oid abc\0# branch.head x\0? neu.txt\0')
const REFUSED = "fatal: '/repo.worktrees/board-12' contains modified or untracked files, use --force to delete it\n"

/** Das Gedächtnis mit einem Worktree, den Minimap angelegt hat und der schon Commits voraus hatte. */
function memoryOf(
  worktrees: Record<string, object> = { [WORKTREE]: { owner: { kind: 'none' }, base: 'main', commitsOn: BRANCH } }
) {
  const appData = {
    read: () => ({ ok: true, value: { '/repo': worktrees } }),
    setKey: vi.fn(() => ({ ok: true })),
    update: vi.fn(() => ({ ok: true }))
  } as unknown as AppData
  return createWorktreeMemory(jsonWorktrees(appData), { error: vi.fn() }, 'posix')
}

const sourcesOf = (cli: ReturnType<typeof fakeGitCli>) => ({
  cli,
  files: folders('/repo', WORKTREE),
  platform: 'posix' as const,
  log: { error: vi.fn() }
})

/** Git für einen sauberen, gesperrten Worktree mit zwei Commits voraus; einzelne Antworten lassen sich ersetzen. */
function aheadGit(answers: Parameters<typeof fakeGitCli>[0] = {}) {
  return fakeGitCli({
    listWorktrees: listing([{ path: WORKTREE, branch: BRANCH, locked: true }]),
    status: CLEAN,
    countCommits: gitOutput('2\n'),
    committedPaths: gitOutput('a.txt\0'),
    sameContent: gitOutput('', 1),
    unlockWorktree: gitOutput(''),
    lockWorktree: gitOutput(''),
    removeWorktree: gitOutput(''),
    deleteBranch: gitOutput(''),
    forceDeleteBranch: gitOutput(''),
    ...answers
  })
}

const notRunning = {
  holds: vi.fn(async () => ({ ending: [], sessions: 0, terminals: 0 })),
  end: vi.fn(async () => 'ended' as const),
  confirmed: []
}
/** Die Befehle, die etwas ändern, in ihrer Reihenfolge. */
const changes = (cli: ReturnType<typeof fakeGitCli>) =>
  cli.calls
    .map(({ command }) => command)
    .filter((command) =>
      [
        'unlockWorktree',
        'lockWorktree',
        'removeWorktree',
        'deleteBranch',
        'forceDeleteBranch',
        'deleteBranchAt'
      ].includes(command)
    )

describe('Worktree entfernen (worktree-management/17, Q36): der Branch bleibt', () => {
  it('bei PR-Schutz weder entsperren noch entfernen, auch bei einer Änderung im letzten Moment', async () => {
    const cli = aheadGit()
    const protectRemoval = vi.fn().mockResolvedValueOnce(false).mockResolvedValue(true)
    const memory = memoryOf()
    expect(await removeWorktree('/repo', WORKTREE, { ...sourcesOf(cli), protectRemoval }, memory, notRunning)).toEqual({
      ok: false,
      reason: 'pr-protected'
    })
    expect(protectRemoval).toHaveBeenCalledWith('/repo', BRANCH, WORKTREE)
    expect(changes(cli)).toEqual([])
    expect(memory.removedOf('/repo')).toEqual([])
  })

  it('n Commits voraus: entsperrt, entfernt ohne --force, löscht keinen Branch, merkt ihn als entfernt', async () => {
    const cli = aheadGit()
    const memory = memoryOf()
    expect(await removeWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({ ok: true })
    expect(changes(cli)).toEqual(['unlockWorktree', 'removeWorktree'])
    expect(memory.removedOf('/repo')).toEqual([WORKTREE])
  })

  it('sauber ohne Commits, fremd angelegt und ungesperrt: entfernt, ohne zu entsperren', async () => {
    const cli = aheadGit({
      listWorktrees: listing([{ path: WORKTREE, branch: BRANCH }]),
      countCommits: gitOutput('0\n')
    })
    const memory = memoryOf({})
    expect(await removeWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({ ok: true })
    expect(changes(cli)).toEqual(['removeWorktree'])
  })

  it.each([
    ['inzwischen offene Änderungen', { status: DIRTY }, 'changed'],
    ['zusammengeführt: dafür gibt es „Aufräumen“', { countCommits: gitOutput('0\n') }, 'changed'],
    ['Git sagt zur Liste nichts Lesbares', { listWorktrees: { reason: 'timeout' } as GitRun }, 'git'],
    ['das Entsperren verweigert', { unlockWorktree: gitOutput('', 128) }, 'git']
  ])('vorher geprüft, nichts entfernt: %s', async (_name, answers, reason) => {
    const cli = aheadGit(answers)
    const memory = memoryOf()
    expect(await removeWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({ ok: false, reason })
    expect(changes(cli).filter((command) => command !== 'unlockWorktree')).toEqual([])
    expect(memory.removedOf('/repo')).toEqual([])
  })

  it('ohne Branch (detached HEAD): nichts entfernt, seine Commits hielte kein Branch', async () => {
    const cli = aheadGit({ listWorktrees: listing([{ path: WORKTREE, head: 'def', locked: true }]) })
    const memory = memoryOf({ [WORKTREE]: { owner: { kind: 'none' }, base: 'main' } })
    expect(await removeWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({
      ok: false,
      reason: 'detached'
    })
    expect(changes(cli)).toEqual([])
    expect(memory.removedOf('/repo')).toEqual([])
  })

  it('ohne Branch: auch Aufräumen entfernt nichts', async () => {
    const cli = aheadGit({
      listWorktrees: listing([{ path: WORKTREE, head: 'def', locked: true }]),
      countCommits: gitOutput('0\n')
    })
    const memory = memoryOf({ [WORKTREE]: { owner: { kind: 'none' }, base: 'main' } })
    const result = await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)
    expect(result.ok).toBe(false)
    expect(changes(cli)).toEqual([])
  })

  it('eine Session läuft darin: nichts entfernt', async () => {
    const cli = aheadGit()
    expect(
      await removeWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), {
        ...notRunning,
        holds: async () => ({ ending: [], sessions: 1, terminals: 0 })
      })
    ).toEqual({
      ok: false,
      reason: 'running'
    })
    expect(changes(cli)).toEqual([])
  })

  it('fremd gesperrt: keine fremde Sperre lösen', async () => {
    const cli = aheadGit()
    expect(
      await removeWorktree(
        '/repo',
        WORKTREE,
        sourcesOf(cli),
        memoryOf({ [WORKTREE]: { commitsOn: BRANCH } }),
        notRunning
      )
    ).toEqual({ ok: false, reason: 'locked' })
    expect(changes(cli)).toEqual([])
  })

  it('kein Worktree dieses Fensters', async () => {
    const cli = aheadGit()
    expect(await removeWorktree('/repo', '/anderswo', sourcesOf(cli), memoryOf(), notRunning)).toEqual({
      ok: false,
      reason: 'unknown'
    })
  })

  it("verweigert Git das Entfernen: wieder gesperrt, Git's erste Zeile im Ergebnis", async () => {
    const cli = aheadGit({ removeWorktree: { stdout: '', stderr: REFUSED, exitCode: 128 } })
    const memory = memoryOf()
    expect(await removeWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({
      ok: false,
      reason: 'remove-refused',
      gitMessage: REFUSED.trim()
    })
    expect(changes(cli)).toEqual(['unlockWorktree', 'removeWorktree', 'lockWorktree'])
    expect(memory.removedOf('/repo')).toEqual([])
  })

  it('nach dem Zeitlimit wieder gesperrt; der Ordner kann halb gelöscht sein', async () => {
    const cli = aheadGit({ removeWorktree: { reason: 'timeout' } })
    expect(await removeWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), notRunning)).toEqual({
      ok: false,
      reason: 'timeout',
      // Ohne Ergebnis von Git bleibt die Reservierung des Ordners (worktree-management/15).
      uncertain: true
    })
  })
})

describe('Worktree entfernen bei „zusammengeführt“ neben der Basis (worktree-management/18, Q39)', () => {
  const elsewhere = () => memoryOf({ [WORKTREE]: { owner: { kind: 'none' }, base: 'develop', commitsOn: BRANCH } })

  it('der Hauptordner steht auf einem anderen Branch: entfernt den Ordner, der Branch bleibt', async () => {
    const cli = aheadGit({ countCommits: gitOutput('0\n') })
    expect(await removeWorktree('/repo', WORKTREE, sourcesOf(cli), elsewhere(), notRunning)).toEqual({ ok: true })
    expect(changes(cli)).toEqual(['unlockWorktree', 'removeWorktree'])
  })

  it('beendet vorher die bestätigte freie Session; eine nicht genannte hält es auf', async () => {
    const free = { ending: [sid('frei')], sessions: 0, terminals: 0 }
    const none = { ending: [], sessions: 0, terminals: 0 }
    const unconfirmed = { holds: vi.fn(async () => free), end: vi.fn(async () => 'ended' as const), confirmed: [] }
    const cli = aheadGit()
    expect(await removeWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), unconfirmed)).toEqual({
      ok: false,
      reason: 'running'
    })
    expect(unconfirmed.end).not.toHaveBeenCalled()
    const confirmed = {
      holds: vi.fn().mockResolvedValueOnce(free).mockResolvedValue(none),
      end: vi.fn(async () => 'ended' as const),
      confirmed: [sid('frei')]
    }
    expect(await removeWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), confirmed)).toEqual({ ok: true })
    expect(confirmed.end).toHaveBeenCalledWith(sid('frei'))
  })
})

describe('Aufräumen nach einem Squash-Merge (worktree-management/17, Q37)', () => {
  it('frisch bestätigt: entfernt und löscht den Branch nur auf dem geprüften Commit, ohne am HEAD des Hauptordners zu messen', async () => {
    let lists = 0
    const cli = aheadGit({
      sameContent: gitOutput('', 0),
      deleteBranchAt: gitOutput(''),
      // Nach `worktree remove` nennt Git ihn nicht mehr.
      listWorktrees: () => (++lists === 1 ? listing([{ path: WORKTREE, branch: BRANCH, locked: true }]) : listing([]))
    })
    const memory = memoryOf()
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({ ok: true })
    expect(changes(cli)).toEqual(['unlockWorktree', 'removeWorktree', 'deleteBranchAt'])
    expect(cli.calls.find(({ command }) => command === 'deleteBranchAt')?.args).toEqual(['/repo', BRANCH, MAIN_HEAD])
    expect(cli.calls.find(({ command }) => command === 'committedPaths')?.args).toEqual(['/repo', 'main', BRANCH, '.'])
    expect(cli.calls.find(({ command }) => command === 'sameContent')?.args).toEqual([
      '/repo',
      'main',
      BRANCH,
      ['a.txt']
    ])
    expect(memory.removedOf('/repo')).toEqual([WORKTREE])
  })

  it('die Seite meinte Squash, frisch ist der Inhalt nicht in der Basis: nichts geändert, nie -D', async () => {
    const cli = aheadGit({ isMerged: gitOutput('', 1) })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), notRunning)).toEqual({
      ok: false,
      reason: 'changed'
    })
    expect(changes(cli)).toEqual([])
  })

  it('sagt Git zum Vergleich nichts Lesbares, gilt der Worktree nicht als zusammengeführt', async () => {
    const cli = aheadGit({ sameContent: { reason: 'failed' } })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), notRunning)).toEqual({
      ok: false,
      reason: 'changed'
    })
    expect(changes(cli)).toEqual([])
  })

  it('zusammengeführt ohne Squash: branch -d, nie -D', async () => {
    const cli = aheadGit({ countCommits: gitOutput('0\n'), isMerged: gitOutput('') })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), notRunning)).toEqual({ ok: true })
    expect(changes(cli)).toEqual(['unlockWorktree', 'removeWorktree', 'deleteBranch'])
    expect(cli.calls.map(({ command }) => command)).not.toContain('sameContent')
  })

  it("verweigert Git beim Aufräumen das Entfernen, nennt das Ergebnis Git's erste Zeile", async () => {
    const cli = aheadGit({
      sameContent: gitOutput('', 0),
      removeWorktree: { stdout: '', stderr: REFUSED, exitCode: 128 }
    })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), notRunning)).toEqual({
      ok: false,
      reason: 'remove-refused',
      gitMessage: REFUSED.trim()
    })
    expect(changes(cli)).toEqual(['unlockWorktree', 'removeWorktree', 'lockWorktree'])
  })
})
