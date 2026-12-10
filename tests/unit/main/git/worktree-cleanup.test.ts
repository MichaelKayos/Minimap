import { describe, expect, it, vi } from 'vitest'
import {
  cleanUpPreview,
  cleanUpWorktree,
  removeEntries,
  removeEntriesPreview
} from '../../../../src/main/git/worktree-cleanup'
import { createWorktreeMemory } from '../../../../src/main/git/worktree-memory'
import type { AppData } from '../../../../src/main/ports/app-data'
import type { GitRun } from '../../../../src/main/ports/git-cli'
import type { WorktreeFiles } from '../../../../src/main/ports/git-files'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'

const MAIN_HEAD = 'd7d5b1d2bdd3804e9bdae2c103695137a670671a'
const CLEAN = gitOutput('# branch.oid abc\0# branch.head x\0')
const DIRTY = gitOutput('# branch.oid abc\0# branch.head x\0? neu.txt\0')
/** Außerhalb des Hauptordners, wie Minimap Worktrees anlegt (worktree-management/04). */
const WORKTREE = '/repo.worktrees/board-12'
const BRANCH = 'minimap/board/12-a'

interface Listed {
  path: string
  branch?: string
  locked?: boolean
}

/** `git worktree list --porcelain` für den Hauptordner `/repo` und seine Worktrees. */
function listing(worktrees: Listed[]): GitRun {
  const block = ({ path, branch, locked }: Listed) =>
    `worktree ${path}\nHEAD ${MAIN_HEAD}\n${branch ? `branch refs/heads/${branch}` : 'detached'}\n${locked ? 'locked\n' : ''}`
  return gitOutput([block({ path: '/repo', branch: 'main' }), ...worktrees.map(block)].join('\n') + '\n')
}

function folders(...paths: string[]): WorktreeFiles {
  return {
    kind: async (entry) => (paths.includes(entry) ? 'directory' : undefined),
    realPath: async (entry) => (paths.includes(entry) ? entry : undefined),
    copyFile: async () => true
  }
}

/** Das Gedächtnis mit einem Worktree, den Minimap angelegt hat und der schon Commits voraus hatte. */
function memoryOf(
  worktrees: Record<string, object> = { [WORKTREE]: { owner: { kind: 'none' }, base: 'main', commitsOn: BRANCH } }
) {
  const setKey = vi.fn()
  const appData = { read: () => ({ '/repo': worktrees }), setKey, update: vi.fn() } as unknown as AppData
  return createWorktreeMemory(appData, { error: vi.fn() }, 'posix')
}

const sourcesOf = (cli: ReturnType<typeof fakeGitCli>, files = folders('/repo', WORKTREE)) => ({
  cli,
  files,
  platform: 'posix' as const,
  log: { error: vi.fn() }
})

/** Git für einen zusammengeführten, sauberen, gesperrten Worktree; einzelne Antworten lassen sich ersetzen. */
function mergedGit(answers: Parameters<typeof fakeGitCli>[0] = {}) {
  return fakeGitCli({
    listWorktrees: listing([{ path: WORKTREE, branch: BRANCH, locked: true }]),
    status: CLEAN,
    countCommits: gitOutput('0\n'),
    isMerged: gitOutput(''),
    unlockWorktree: gitOutput(''),
    lockWorktree: gitOutput(''),
    removeWorktree: gitOutput(''),
    deleteBranch: gitOutput(''),
    listIgnored: gitOutput('.env\0node_modules/\0'),
    ...answers
  })
}

const notRunning = async () => false
/** Die Befehle, die etwas ändern, in ihrer Reihenfolge. */
const changes = (cli: ReturnType<typeof fakeGitCli>) =>
  cli.calls
    .map(({ command }) => command)
    .filter((command) =>
      ['unlockWorktree', 'lockWorktree', 'removeWorktree', 'deleteBranch', 'pruneWorktrees'].includes(command)
    )

describe('Aufräumen: Reihenfolge der Schritte', () => {
  it('entsperrt, entfernt ohne --force und löscht den Branch mit -d, merkt ihn als entfernt', async () => {
    const cli = mergedGit()
    const memory = memoryOf()
    const result = await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)
    expect(result).toEqual({ ok: true })
    expect(changes(cli)).toEqual(['unlockWorktree', 'removeWorktree', 'deleteBranch'])
    expect(cli.calls.find(({ command }) => command === 'deleteBranch')?.args).toEqual(['/repo', BRANCH])
    expect(memory.removedOf('/repo')).toEqual([WORKTREE])
  })

  it('misst „zusammengeführt“ für branch -d am HEAD des Hauptordners', async () => {
    const cli = mergedGit()
    await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), notRunning)
    expect(cli.calls.find(({ command }) => command === 'isMerged')?.args).toEqual(['/repo', BRANCH, MAIN_HEAD])
  })

  it('ein ungesperrter, fremder Worktree wird nicht entsperrt', async () => {
    const cli = mergedGit({ listWorktrees: listing([{ path: WORKTREE, branch: BRANCH }]) })
    const memory = memoryOf({ [WORKTREE]: { commitsOn: BRANCH } })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({ ok: true })
    expect(changes(cli)).toEqual(['removeWorktree', 'deleteBranch'])
  })

  it('ein eigener, den die Liste nicht als gesperrt nennt (Git vor 2.31): Ein Nein beim Entsperren hält nicht auf', async () => {
    const cli = mergedGit({
      listWorktrees: listing([{ path: WORKTREE, branch: BRANCH }]),
      unlockWorktree: gitOutput('', 128)
    })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), notRunning)).toEqual({ ok: true })
    expect(changes(cli)).toEqual(['unlockWorktree', 'removeWorktree', 'deleteBranch'])
  })
})

describe('Aufräumen: vorher geprüft, nichts geändert', () => {
  it.each([
    ['inzwischen ungespeicherte Änderungen', { status: DIRTY }, 'changed'],
    ['inzwischen wieder Commits voraus', { countCommits: gitOutput('2\n') }, 'changed'],
    ['nicht im HEAD des Hauptordners', { isMerged: gitOutput('', 1) }, 'unmerged'],
    ['Git sagt zu merge-base nichts Lesbares', { isMerged: { reason: 'failed' } as GitRun }, 'git'],
    ['Git sagt zur Liste nichts Lesbares', { listWorktrees: { reason: 'timeout' } as GitRun }, 'git'],
    ['das Entsperren verweigert', { unlockWorktree: gitOutput('', 128) }, 'git']
  ])('%s', async (_name, answers, reason) => {
    const cli = mergedGit(answers)
    const memory = memoryOf()
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({ ok: false, reason })
    expect(changes(cli).filter((command) => command !== 'unlockWorktree')).toEqual([])
    expect(memory.removedOf('/repo')).toEqual([])
  })

  it('nie vorher voraus: „sauber“ ist nicht „zusammengeführt“', async () => {
    const cli = mergedGit()
    const memory = memoryOf({ [WORKTREE]: { owner: { kind: 'none' }, base: 'main' } })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({
      ok: false,
      reason: 'changed'
    })
    expect(changes(cli)).toEqual([])
  })

  it('eine Session läuft darin', async () => {
    const cli = mergedGit()
    const running = vi.fn(async () => true)
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), running)).toEqual({
      ok: false,
      reason: 'running'
    })
    expect(running).toHaveBeenCalledWith(WORKTREE)
    expect(changes(cli)).toEqual([])
  })

  it('der Ordner fehlt inzwischen', async () => {
    const cli = mergedGit()
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli, folders('/repo')), memoryOf(), notRunning)).toEqual({
      ok: false,
      reason: 'changed'
    })
    expect(changes(cli)).toEqual([])
  })

  it.each([
    ['ein Pfad, den Git nicht nennt', '/anderswo'],
    ['der Hauptordner selbst', '/repo']
  ])('%s', async (_name, path) => {
    const cli = mergedGit()
    expect(await cleanUpWorktree('/repo', path, sourcesOf(cli), memoryOf(), notRunning)).toEqual({
      ok: false,
      reason: 'unknown'
    })
    expect(changes(cli)).toEqual([])
  })
})

describe('Aufräumen: ein Schritt scheitert', () => {
  it('verweigert Git das Entfernen, sperrt Minimap wieder; kein branch -d', async () => {
    const cli = mergedGit({ removeWorktree: gitOutput('', 128) })
    const memory = memoryOf()
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({
      ok: false,
      reason: 'remove-refused'
    })
    expect(changes(cli)).toEqual(['unlockWorktree', 'removeWorktree', 'lockWorktree'])
    expect(memory.removedOf('/repo')).toEqual([])
  })

  it('nach dem Zeitlimit kein branch -d: Der Ordner kann halb gelöscht sein', async () => {
    const cli = mergedGit({ removeWorktree: { reason: 'timeout' } })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), notRunning)).toEqual({
      ok: false,
      reason: 'timeout'
    })
    expect(changes(cli)).toEqual(['unlockWorktree', 'removeWorktree', 'lockWorktree'])
  })

  it('was nicht entsperrt wurde, wird nicht gesperrt', async () => {
    const cli = mergedGit({
      listWorktrees: listing([{ path: WORKTREE, branch: BRANCH }]),
      removeWorktree: gitOutput('', 128)
    })
    const memory = memoryOf({ [WORKTREE]: { commitsOn: BRANCH } })
    await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)
    expect(changes(cli)).toEqual(['removeWorktree'])
  })

  it('verweigert branch -d, ist der Worktree trotzdem weg und der Branch bleibt', async () => {
    const cli = mergedGit({ deleteBranch: gitOutput('', 1) })
    const memory = memoryOf()
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({
      ok: false,
      reason: 'branch-kept'
    })
    expect(memory.removedOf('/repo')).toEqual([WORKTREE])
  })
})

describe('Rückfrage beim Aufräumen', () => {
  it('nennt Ordner, Branch und die ignorierten Dateien im Worktree, nicht im Hauptordner', async () => {
    const cli = mergedGit()
    expect(await cleanUpPreview('/repo', WORKTREE, sourcesOf(cli))).toEqual({
      ok: true,
      path: WORKTREE,
      branch: BRANCH,
      ignored: ['.env', 'node_modules/']
    })
    expect(cli.calls.find(({ command }) => command === 'listIgnored')?.args).toEqual([WORKTREE])
  })

  it('ein fremder Pfad', async () => {
    expect(await cleanUpPreview('/repo', '/anderswo', sourcesOf(mergedGit()))).toEqual({ ok: false, reason: 'unknown' })
  })

  it('ls-files scheitert', async () => {
    const cli = mergedGit({ listIgnored: { reason: 'failed' } })
    expect(await cleanUpPreview('/repo', WORKTREE, sourcesOf(cli))).toEqual({ ok: false, reason: 'git' })
  })
})

describe('Eintrag entfernen (Q30)', () => {
  const GONE_OWN = '/repo.worktrees/board-09'
  const GONE_FOREIGN = '/repo.worktrees/fremd'
  const LOCKED_FOREIGN = '/repo.worktrees/gesperrt'
  const entries = [
    { path: WORKTREE, branch: BRANCH, locked: true },
    { path: GONE_OWN, branch: 'minimap/board/09-x', locked: true },
    { path: GONE_FOREIGN, branch: 'fremd' },
    { path: LOCKED_FOREIGN, branch: 'gesperrt', locked: true }
  ]
  const memory = () =>
    memoryOf({
      [WORKTREE]: { owner: { kind: 'none' }, base: 'main' },
      [GONE_OWN]: { owner: { kind: 'ticket', feature: 'board', number: '09' }, base: 'main' }
    })
  /** Nach `prune` nennt Git nur noch, was blieb. */
  function pruningGit(prune: GitRun = gitOutput('')) {
    let pruned = false
    return fakeGitCli({
      listWorktrees: () =>
        listing(pruned ? entries.filter(({ path }) => path === WORKTREE || path === LOCKED_FOREIGN) : entries),
      unlockWorktree: gitOutput(''),
      pruneWorktrees: () => {
        pruned = true
        return prune
      }
    })
  }

  it('die Rückfrage nennt alle Einträge ohne Ordner und ihre Branches, ohne fremd gesperrte', async () => {
    expect(await removeEntriesPreview('/repo', sourcesOf(pruningGit()), memory())).toEqual({
      ok: true,
      entries: [
        { path: GONE_OWN, branch: 'minimap/board/09-x' },
        { path: GONE_FOREIGN, branch: 'fremd' }
      ]
    })
  })

  it('löst nur die eigene Sperre, dann prune; nie branch -d; merkt die entfernten', async () => {
    const cli = pruningGit()
    const remembered = memory()
    expect(await removeEntries('/repo', [GONE_FOREIGN, GONE_OWN], sourcesOf(cli), remembered)).toEqual({ ok: true })
    expect(changes(cli)).toEqual(['unlockWorktree', 'pruneWorktrees'])
    expect(cli.calls.find(({ command }) => command === 'unlockWorktree')?.args).toEqual(['/repo', GONE_OWN])
    expect(cli.calls.some(({ command }) => command === 'deleteBranch')).toBe(false)
    expect(remembered.removedOf('/repo').toSorted()).toEqual([GONE_OWN, GONE_FOREIGN].toSorted())
  })

  it('sind es nicht mehr die bestätigten Einträge, geschieht nichts', async () => {
    const cli = pruningGit()
    expect(await removeEntries('/repo', [GONE_OWN], sourcesOf(cli), memory())).toEqual({
      ok: false,
      reason: 'changed'
    })
    expect(changes(cli)).toEqual([])
  })

  it('verweigert Git prune, gilt nichts als entfernt', async () => {
    const remembered = memory()
    expect(
      await removeEntries('/repo', [GONE_OWN, GONE_FOREIGN], sourcesOf(pruningGit(gitOutput('', 1))), remembered)
    ).toEqual({ ok: false, reason: 'git' })
    expect(remembered.removedOf('/repo')).toEqual([])
  })
})
