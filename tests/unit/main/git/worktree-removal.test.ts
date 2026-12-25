import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { describe, expect, it, vi } from 'vitest'
import { createWorktreeUse } from '@src/main/git/worktree-use'
import { createWorktreeRemoval } from '@src/main/git/worktree-removal'
import { createWorktreeMemory } from '@src/main/git/worktree-memory'
import type { AppData } from '@src/main/ports/app-data'
import type { GitRun } from '@src/main/ports/git-cli'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { CLEAN, folders, listing, MAIN_HEAD } from './worktree-watch-fakes'
import type { SessionId } from '@src/shared/brands'
import { sid } from '@tests/fakes/session-id'

/** Entfernen mit dem Nachsehen danach: offene Shells zählen wie Sessions, beim halben Worktree nicht (worktree-management/17, 22). */
const WORKTREE = '/repo.worktrees/session-7f3a'
const BRANCH = 'minimap/session-7f3a'

function setup(
  shellFolders: string[],
  answers: Parameters<typeof fakeGitCli>[0] = {},
  remembered: object = {},
  sessions: { id: SessionId; worktree: string; location: 'nowhere' }[] = [],
  previousWriter?: (path: string) => Promise<boolean>
) {
  const cli = fakeGitCli({
    listWorktrees: listing([{ path: WORKTREE, branch: BRANCH, locked: true }]),
    status: CLEAN,
    countCommits: gitOutput('0\n'),
    unlockWorktree: gitOutput(''),
    removeWorktree: gitOutput(''),
    forceRemoveWorktree: gitOutput(''),
    forceDeleteBranch: gitOutput(''),
    ...answers
  })
  const appData = {
    read: () => ({
      ok: true,
      value: { '/repo': { [WORKTREE]: { owner: { kind: 'none' }, base: 'main', ...remembered } } }
    }),
    setKey: vi.fn(() => ({ ok: true })),
    update: vi.fn(() => ({ ok: true }))
  } as unknown as AppData
  const memory = createWorktreeMemory(jsonWorktrees(appData), { error: vi.fn() }, 'posix')
  const changed = vi.fn()
  const use = createWorktreeUse('posix')
  const sources = {
    cli,
    files: folders('/repo', WORKTREE),
    previousWriter,
    platform: 'posix' as const,
    log: { error: vi.fn() },
    reserveCleanup: use.reserveCleanup
  }
  const activity = {
    sessions: { environmentSessions: async () => sessions },
    terminals: { isStartingIn: () => false, isResuming: () => false, shellFolders: () => shellFolders },
    end: vi.fn(async () => 'ended' as const)
  }
  return { cli, changed, activity, use, removal: createWorktreeRemoval(sources, memory, changed) }
}

describe('createWorktreeRemoval', () => {
  it('entfernt die Arbeitskopie eines Schreibers aus einer früheren App-Instanz nicht', async () => {
    const { cli, activity, removal } = setup([], {}, {}, [], async (path) => path === WORKTREE)
    expect(await removal.removeWorktree('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'running' })
    expect(cli.calls.some(({ command }) => command === 'removeWorktree')).toBe(false)
  })
  it('„Worktree entfernen …“ verweigert bei offener Shell im Worktree mit `running`', async () => {
    const { cli, changed, activity, removal } = setup([`${WORKTREE}/src`])
    expect(await removal.removeWorktree('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'running' })
    expect(cli.calls.some(({ command }) => command === 'removeWorktree')).toBe(false)
    expect(changed).not.toHaveBeenCalled()
  })

  it.each(['cleanUp', 'removeWorktree'] as const)(
    '%s sperrt wieder, wenn eine Session beim Entsperren fortgesetzt wird',
    async (action) => {
      let resuming = false
      const { cli, activity, removal } = setup(
        [],
        {
          isMerged: gitOutput(''),
          unlockWorktree: () => {
            resuming = true
            return gitOutput('')
          },
          lockWorktree: gitOutput('')
        },
        action === 'cleanUp' ? { commitsOn: BRANCH } : {},
        [{ id: sid('a'), worktree: WORKTREE, location: 'nowhere' }]
      )
      activity.terminals.isResuming = () => resuming
      expect(await removal[action]('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'running' })
      expect(cli.calls.map(({ command }) => command)).toContain('lockWorktree')
      expect(cli.calls.some(({ command }) => /emoveWorktree/.test(command))).toBe(false)
    }
  )

  it('ein Shell-Start, der den Ordner schon reserviert hat, hält „Worktree entfernen …“ und Verwerfen auf (worktree-management/15)', async () => {
    const { cli, activity, removal, use } = setup([])
    const starting = use.reserveShellFolder(`${WORKTREE}/src`)
    expect(await removal.removeWorktree('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'running' })
    expect(await removal.discardIncomplete('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'used' })
    expect(cli.calls.some(({ command }) => /emoveWorktree/.test(command))).toBe(false)
    starting?.dispose()
    expect(await removal.removeWorktree('/repo', WORKTREE, activity)).toEqual({ ok: true })
  })

  it('während „Worktree entfernen …“ startet dort keine Shell, danach wieder (worktree-management/15)', async () => {
    let finish!: (run: GitRun) => void
    const { cli, activity, removal, use } = setup([])
    cli.removeWorktree = vi.fn(() => new Promise<GitRun>((done) => (finish = done)))
    const removing = removal.removeWorktree('/repo', WORKTREE, activity)
    await vi.waitFor(() => expect(cli.removeWorktree).toHaveBeenCalled())
    expect(use.reserveShellFolder(WORKTREE)).toBeUndefined()
    finish(gitOutput('', 1))
    expect(await removing).toEqual({ ok: false, reason: 'remove-refused' })
    expect(use.reserveShellFolder(WORKTREE)).toBeDefined()
  })

  it('ohne Shell entfernt es und die Beobachter sehen nach', async () => {
    const { changed, activity, removal } = setup([])
    expect(await removal.removeWorktree('/repo', WORKTREE, activity)).toEqual({ ok: true })
    expect(changed).toHaveBeenCalledWith('/repo')
  })

  it('den halben Worktree verwirft es nur, wenn das Anlegen ihn eben als unvollständig meldete', async () => {
    const { changed, activity, removal } = setup([])
    expect(await removal.discardIncomplete('/repo', WORKTREE, activity)).toEqual({
      ok: false,
      reason: 'not-incomplete'
    })
    removal.noteCreated('/repo', { reason: 'incomplete', worktree: WORKTREE })
    expect(await removal.discardIncomplete('/repo', WORKTREE, activity)).toEqual({ ok: true })
    expect(changed).toHaveBeenCalledWith('/repo')
  })

  it('nach einem Zeitlimit beim Verwerfen geht ein zweites Verwerfen weiter und gibt den Ordner danach frei (worktree-management/15)', async () => {
    const { cli, activity, removal, use } = setup([], { forceRemoveWorktree: { reason: 'timeout' } })
    removal.noteCreated('/repo', { reason: 'incomplete', worktree: WORKTREE })
    expect(await removal.discardIncomplete('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'timeout' })
    expect(use.reserveShellFolder(WORKTREE)).toBeUndefined()
    cli.forceRemoveWorktree = vi.fn(async () => gitOutput(''))
    expect(await removal.discardIncomplete('/repo', WORKTREE, activity)).toEqual({ ok: true })
    expect(use.reserveShellFolder(WORKTREE)).toBeDefined()
  })

  it('wirft das Verwerfen, gibt es den Ordner wieder frei', async () => {
    const { cli, activity, removal, use } = setup([])
    removal.noteCreated('/repo', { reason: 'incomplete', worktree: WORKTREE })
    cli.forceRemoveWorktree = vi.fn(async () => {
      throw new Error('kaputt')
    })
    await expect(removal.discardIncomplete('/repo', WORKTREE, activity)).rejects.toThrow('kaputt')
    expect(use.reserveShellFolder(WORKTREE)).toBeDefined()
  })

  it('den halben Worktree verwirft es nicht mit --force, wenn eine Shell darin offen ist', async () => {
    const { cli, activity, removal } = setup([WORKTREE])
    removal.noteCreated('/repo', { reason: 'incomplete', worktree: WORKTREE })
    expect(await removal.discardIncomplete('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'used' })
    expect(cli.calls.some(({ command }) => command === 'forceRemoveWorktree')).toBe(false)
  })

  it('auch eine beendete Session darin hält ihn: Ihr Transkript nennt den Ordner', async () => {
    const { cli, activity, removal } = setup([], {}, {}, [{ id: sid('alt'), worktree: WORKTREE, location: 'nowhere' }])
    removal.noteCreated('/repo', { reason: 'incomplete', worktree: WORKTREE })
    expect(await removal.discardIncomplete('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'used' })
    expect(cli.calls.some(({ command }) => command === 'forceRemoveWorktree')).toBe(false)
  })

  it('startet eine Session oder Shell darin, ist er nicht mehr der halbe aus diesem Lauf', async () => {
    const { cli, activity, removal } = setup([])
    removal.noteCreated('/repo', { reason: 'incomplete', worktree: WORKTREE })
    removal.noteUsed('/repo', WORKTREE)
    expect(await removal.discardIncomplete('/repo', WORKTREE, activity)).toEqual({
      ok: false,
      reason: 'not-incomplete'
    })
    expect(cli.calls.some(({ command }) => command === 'forceRemoveWorktree')).toBe(false)
  })

  it('nach Zeitlimit bleibt der Squash-Branch, wenn die Basis gewechselt hat', async () => {
    const tip = 'a'.repeat(40)
    let first = true
    const { cli, activity, removal } = setup([], {
      listWorktrees: () =>
        first
          ? listing([{ path: WORKTREE, branch: BRANCH, head: tip, locked: true }])
          : gitOutput(`worktree /repo\nHEAD ${MAIN_HEAD}\nbranch refs/heads/andere\n\n`),
      countCommits: gitOutput('1\n'),
      committedPaths: gitOutput('a.txt\0'),
      sameContent: gitOutput(''),
      removeWorktree: { reason: 'timeout' },
      deleteBranchAt: gitOutput('')
    })
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'timeout' })
    first = false
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'branch-kept' })
    expect(cli.calls.some(({ command }) => /delete/i.test(command))).toBe(false)
  })

  it('„Branch löschen …“ nach einem Squash-Merge: nur auf dem geprüften Commit, wie Aufräumen, nie -D oder -d', async () => {
    let deleteAt: GitRun = gitOutput('', 1)
    let lists = 0
    let content = gitOutput('')
    const { cli, activity, removal } = setup(
      [],
      {
        // Nach `worktree remove` nennt Git ihn nicht mehr.
        listWorktrees: () =>
          ++lists === 1 ? listing([{ path: WORKTREE, branch: BRANCH, locked: true }]) : listing([]),
        countCommits: gitOutput('2\n'),
        isMerged: gitOutput('', 1),
        committedPaths: gitOutput('a.txt\0'),
        sameContent: () => content,
        deleteBranchAt: () => deleteAt
      },
      { commitsOn: BRANCH }
    )
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toMatchObject({ ok: false, reason: 'branch-kept' })
    deleteAt = gitOutput('')
    content = gitOutput('', 1)
    expect(await removal.deleteKeptBranch('/repo', BRANCH)).toEqual({ ok: false, reason: 'refused' })
    content = gitOutput('')
    expect(await removal.deleteKeptBranch('/repo', BRANCH)).toEqual({ ok: true })
    const deletions = cli.calls.filter(({ command }) => /delete/i.test(command))
    expect(deletions.map(({ command, args }) => [command, ...args])).toEqual([
      ['deleteBranchAt', '/repo', BRANCH, MAIN_HEAD],
      ['deleteBranchAt', '/repo', BRANCH, MAIN_HEAD]
    ])
  })

  it('„Branch löschen …“ löscht nur den Branch, den Aufräumen hier stehen ließ, und nur mit -d', async () => {
    let deleted: GitRun = { stdout: '', stderr: `error: branch '${BRANCH}' not found\n`, exitCode: 1 }
    const { cli, changed, activity, removal } = setup(
      [],
      {
        countCommits: gitOutput('0\n'),
        isMerged: gitOutput(''),
        deleteBranch: () => deleted
      },
      { commitsOn: BRANCH }
    )
    expect(await removal.deleteKeptBranch('/repo', BRANCH)).toEqual({ ok: false, reason: 'unknown' })
    expect(cli.calls.some(({ command }) => command === 'deleteBranch')).toBe(false)
    const cleaned = await removal.cleanUp('/repo', WORKTREE, activity)
    expect(cleaned).toEqual({ ok: false, reason: 'branch-kept', gitMessage: `error: branch '${BRANCH}' not found` })
    expect(await removal.deleteKeptBranch('/repo', BRANCH)).toMatchObject({ ok: false, reason: 'refused' })
    expect(await removal.deleteKeptBranch('/anders', BRANCH)).toEqual({ ok: false, reason: 'unknown' })
    deleted = gitOutput('')
    changed.mockClear()
    expect(await removal.deleteKeptBranch('/repo', BRANCH)).toEqual({ ok: true })
    expect(changed).toHaveBeenCalledWith('/repo')
    expect(await removal.deleteKeptBranch('/repo', BRANCH)).toEqual({ ok: false, reason: 'unknown' })
    expect(cli.calls.map(({ command }) => command)).not.toContain('forceDeleteBranch')
  })
})
