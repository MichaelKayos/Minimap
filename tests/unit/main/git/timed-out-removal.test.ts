import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { describe, expect, it, vi } from 'vitest'
import { createWorktreeUse } from '@src/main/git/worktree-use'
import { createWorktreeRemoval } from '@src/main/git/worktree-removal'
import { createWorktreeMemory } from '@src/main/git/worktree-memory'
import type { AppData } from '@src/main/ports/app-data'
import type { GitRun } from '@src/main/ports/git-cli'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { CLEAN, folders, listing } from './worktree-watch-fakes'

/** „Erneut versuchen“ nach einem Zeitlimit beim Entfernen (worktree-management/18): kein toter Weg mehr. */
const WORKTREE = '/repo.worktrees/board-12'
const BRANCH = 'minimap/board/12-a'
const HALF = gitOutput('# branch.oid abc\0# branch.head x\x001 .D N... 100644 100644 000000 aaa aaa f1.txt\0')
const NEW_FILE = gitOutput(
  '# branch.oid abc\0# branch.head x\x001 .D N... 100644 100644 000000 aaa aaa f1.txt\0? neu.txt\0'
)
const LISTED = listing([{ path: WORKTREE, branch: BRANCH, locked: true }])

/**
 * Ein zusammengeführter, eigener Worktree, dessen erstes `worktree remove` am
 * Zeitlimit endet; danach antwortet Git, wie `after` sagt. `gitFile`: ob `.git` im Ordner noch liegt.
 */
function setup({
  after = HALF,
  gitFile = true,
  lists = [LISTED],
  held = false,
  initial = CLEAN
}: { after?: GitRun; gitFile?: boolean; lists?: GitRun[]; held?: boolean; initial?: GitRun } = {}) {
  let status = initial
  let holding = false
  let attempts = 0
  const listed = [LISTED, ...lists]
  const cli = fakeGitCli({
    listWorktrees: () => (listed.length > 1 ? listed.shift()! : listed[0]!),
    status: () => status,
    countCommits: gitOutput('0\n'),
    isMerged: gitOutput(''),
    unlockWorktree: gitOutput(''),
    lockWorktree: gitOutput(''),
    removeWorktree: () => (++attempts === 1 ? { reason: 'timeout' } : gitOutput('')),
    forceRemoveWorktree: gitOutput(''),
    pruneWorktrees: gitOutput(''),
    deleteBranch: gitOutput('')
  })
  const appData = {
    read: () => ({
      ok: true,
      value: { '/repo': { [WORKTREE]: { owner: { kind: 'none' }, base: 'main', commitsOn: BRANCH } } }
    }),
    setKey: vi.fn(() => ({ ok: true })),
    update: vi.fn(() => ({ ok: true }))
  } as unknown as AppData
  const memory = createWorktreeMemory(jsonWorktrees(appData), { error: vi.fn() }, 'posix')
  const paths = ['/repo', WORKTREE, ...(gitFile ? [`${WORKTREE}/.git`] : [])]
  const use = createWorktreeUse('posix')
  const sources = {
    cli,
    files: folders(...paths),
    platform: 'posix' as const,
    log: { error: vi.fn() },
    reserveCleanup: use.reserveCleanup
  }
  const activity = {
    sessions: { environmentSessions: async () => [] },
    terminals: { isStartingIn: () => false, isResuming: () => false, shellFolders: () => (holding ? [WORKTREE] : []) },
    end: vi.fn(async () => 'ended' as const)
  }
  const removal = createWorktreeRemoval(sources, memory, vi.fn())
  /** Das erste Aufräumen endet am Zeitlimit; danach steht der Ordner, wie `after` sagt. */
  const timeOut = async () => {
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toMatchObject({ ok: false, reason: 'timeout' })
    status = after
    holding = held
  }
  const commands = () => cli.calls.map(({ command }) => command)
  return { cli, memory, activity, removal, timeOut, commands, use }
}

describe('Erneut versuchen nach dem Zeitlimit', () => {
  it('halb gelöscht, nur Git hat gelöscht: entfernt mit --force, dann der Branch wie geplant', async () => {
    const { activity, removal, timeOut, commands, memory } = setup()
    await timeOut()
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: true })
    expect(commands().filter((command) => /emove|elete/.test(command))).toEqual([
      'removeWorktree',
      'forceRemoveWorktree',
      'deleteBranch'
    ])
    expect(memory.removedOf('/repo')).toEqual([WORKTREE])
  })

  it('hält den Ordner seit dem Zeitlimit für Shells reserviert; gibt ihn erst nach dem gelungenen Versuch frei (worktree-management/15)', async () => {
    const { activity, removal, timeOut, use } = setup()
    await timeOut()
    expect(use.reserveShellFolder(`${WORKTREE}/src`)).toBeUndefined()
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: true })
    expect(use.reserveShellFolder(`${WORKTREE}/src`)).toBeDefined()
  })

  it('ist noch alles sauber, prüft auch Git wieder ohne --force', async () => {
    const { activity, removal, timeOut, commands } = setup({ after: CLEAN })
    await timeOut()
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: true })
    expect(commands().filter((command) => /emove/.test(command))).toEqual(['removeWorktree', 'removeWorktree'])
  })

  it('ist darin inzwischen etwas neu, nie --force: `changed`', async () => {
    const { activity, removal, timeOut, commands } = setup({ after: NEW_FILE })
    await timeOut()
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'changed' })
    expect(commands()).not.toContain('forceRemoveWorktree')
  })

  it('startet während des Status eine Session, bleibt der Worktree samt Branch erhalten', async () => {
    const { cli, activity, removal, timeOut, commands } = setup()
    await timeOut()
    vi.spyOn(cli, 'status').mockImplementationOnce(async () => {
      activity.terminals.isStartingIn = () => true
      return HALF
    })
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'running' })
    expect(commands()).not.toContain('forceRemoveWorktree')
    expect(commands()).not.toContain('deleteBranch')
  })

  it('ein erst beim letzten Status gemeldeter Start verhindert das Erzwingen', async () => {
    const { cli, activity, removal, timeOut, commands } = setup()
    await timeOut()
    vi.spyOn(cli, 'status')
      .mockResolvedValueOnce(HALF)
      .mockImplementationOnce(async () => {
        activity.terminals.isStartingIn = () => true
        return HALF
      })
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'running' })
    expect(commands()).not.toContain('forceRemoveWorktree')
    expect(commands().at(-1)).toBe('lockWorktree')
  })

  it('eine neue Datei während der letzten Sessionprüfung verhindert --force', async () => {
    const { cli, activity, removal, timeOut, commands } = setup()
    await timeOut()
    activity.sessions.environmentSessions = async () => {
      vi.spyOn(cli, 'status').mockResolvedValue(NEW_FILE)
      return []
    }
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'changed' })
    expect(commands()).not.toContain('forceRemoveWorktree')
    expect(commands().at(-1)).toBe('lockWorktree')
  })

  it('schlägt der Status unmittelbar vor dem Erzwingen fehl, bleibt alles gesperrt', async () => {
    const { cli, activity, removal, timeOut, commands } = setup()
    await timeOut()
    vi.spyOn(cli, 'status').mockResolvedValueOnce(HALF).mockResolvedValueOnce({ reason: 'failed' })
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'changed' })
    expect(commands()).not.toContain('forceRemoveWorktree')
    expect(commands().at(-1)).toBe('lockWorktree')
  })

  it('ohne .git verhindert ein Start beim Entsperren auch prune', async () => {
    const { cli, activity, removal, timeOut, commands } = setup({ gitFile: false })
    await timeOut()
    vi.spyOn(cli, 'unlockWorktree').mockImplementationOnce(async () => {
      activity.terminals.isStartingIn = () => true
      return gitOutput('')
    })
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'running' })
    expect(commands()).not.toContain('pruneWorktrees')
    expect(commands().at(-1)).toBe('lockWorktree')
  })

  it('hält ihn etwas, nie --force: `running`', async () => {
    const { activity, removal, timeOut, commands } = setup({ held: true })
    await timeOut()
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'running' })
    expect(commands()).not.toContain('forceRemoveWorktree')
  })

  it('führt Git ihn nicht mehr, ist er entfernt; der Branch folgt', async () => {
    const { activity, removal, timeOut, commands } = setup({ lists: [listing([])] })
    await timeOut()
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: true })
    expect(commands()).toContain('deleteBranch')
    expect(commands()).not.toContain('forceRemoveWorktree')
  })

  it('fehlt schon .git: kein status (er läse ein Repo darüber), prune nimmt nur ihn', async () => {
    const { cli, activity, removal, timeOut, commands } = setup({ gitFile: false, lists: [LISTED, listing([])] })
    await timeOut()
    cli.statusCalls.length = 0
    expect(await removal.removeWorktree('/repo', WORKTREE, activity)).toEqual({ ok: true })
    expect(cli.statusCalls).toEqual([])
    expect(commands()).toContain('pruneWorktrees')
    expect(commands()).not.toContain('forceRemoveWorktree')
  })

  it('nähme prune andere Einträge mit, nichts: `changed`', async () => {
    const other = listing([
      { path: WORKTREE, branch: BRANCH, locked: true },
      { path: '/repo.worktrees/weg', branch: 'x' }
    ])
    const { activity, removal, timeOut, commands } = setup({ gitFile: false, lists: [other] })
    await timeOut()
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'changed' })
    expect(commands()).not.toContain('pruneWorktrees')
  })

  it('ohne Zeitlimit vorher nie --force, auch wenn Dateien fehlen', async () => {
    // Halb gelöscht, ohne dass Minimap ihn vorher entfernen wollte.
    const { activity, removal, cli } = setup({ initial: HALF })
    expect(await removal.cleanUp('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'changed' })
    expect(cli.calls.map(({ command }) => command)).not.toContain('forceRemoveWorktree')
  })
})
