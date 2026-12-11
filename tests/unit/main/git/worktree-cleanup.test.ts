import { describe, expect, it, vi } from 'vitest'
import { sid } from '@tests/fakes/session-id'
import { cleanUpPreview, cleanUpWorktree, removeEntries, removeEntriesPreview } from '@src/main/git/worktree-cleanup'
import type { WorktreeGuard } from '@src/main/git/worktree-holds'
import type { EndFree, WorktreeHolds } from '@src/shared/git/worktree-holds'
import { createWorktreeMemory } from '@src/main/git/worktree-memory'
import type { AppData } from '@src/main/ports/app-data'
import type { GitRun } from '@src/main/ports/git-cli'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { fakeWorktreeFiles } from '../../../fakes/worktree-files'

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

const folders = (...paths: string[]) => fakeWorktreeFiles(paths)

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

const NOTHING: WorktreeHolds = { ending: [], sessions: 0, terminals: 0 }
/** Was den Worktree hält: frisch gelesen nacheinander `holds` (der letzte bleibt), beendet mit `end`. */
function guardOf(holds: WorktreeHolds[] = [NOTHING], confirmed: string[] = [], ends: EndFree = 'ended') {
  const answers = [...holds]
  return {
    holds: vi.fn(async (_path: string) => (answers.length > 1 ? answers.shift()! : answers[0]!)),
    end: vi.fn(async () => ends),
    wait: vi.fn(async () => {}),
    confirmed: confirmed.map(sid)
  } satisfies WorktreeGuard
}
const notRunning = guardOf()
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

  it('ein fremd gesperrter Worktree: keine fremde Sperre lösen, nichts geändert', async () => {
    const cli = mergedGit()
    const memory = memoryOf({ [WORKTREE]: { commitsOn: BRANCH } })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({
      ok: false,
      reason: 'locked'
    })
    expect(changes(cli)).toEqual([])
    expect(memory.removedOf('/repo')).toEqual([])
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

describe('Aufräumen: welcher Weg den Branch löscht (Q37)', () => {
  /** Git für einen per Squash zusammengeführten Worktree: zwei Commits voraus, jede Datei steht in der Basis genauso. */
  const squashedGit = (answers: Parameters<typeof fakeGitCli>[0] = {}) => {
    // Nach `worktree remove` nennt Git ihn nicht mehr.
    let lists = 0
    return mergedGit({
      listWorktrees: () => (++lists === 1 ? listing([{ path: WORKTREE, branch: BRANCH, locked: true }]) : listing([])),
      countCommits: gitOutput('2\n'),
      isMerged: gitOutput('', 1),
      committedPaths: gitOutput('a.txt\0'),
      sameContent: gitOutput(''),
      deleteBranchAt: gitOutput(''),
      ...answers
    })
  }
  const deletions = (cli: ReturnType<typeof fakeGitCli>) =>
    cli.calls.filter(({ command }) => ['deleteBranch', 'forceDeleteBranch', 'deleteBranchAt'].includes(command))

  it('kam inzwischen ein Commit dazu, verweigert Git, und der Branch bleibt', async () => {
    const moved = `error: cannot lock ref 'refs/heads/${BRANCH}': is at abc but expected ${MAIN_HEAD}\n`
    const cli = squashedGit({ deleteBranchAt: { stdout: '', stderr: moved, exitCode: 1 } })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), notRunning)).toMatchObject({
      ok: false,
      reason: 'branch-kept',
      keptBranch: { branch: BRANCH, squash: true, tip: MAIN_HEAD }
    })
  })

  it('steht der Branch inzwischen irgendwo ausgecheckt, löscht es ihn nicht', async () => {
    let lists = 0
    const cli = squashedGit({
      listWorktrees: () =>
        ++lists === 1
          ? listing([{ path: WORKTREE, branch: BRANCH, locked: true }])
          : listing([{ path: '/repo.worktrees/anders', branch: BRANCH }])
    })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), notRunning)).toMatchObject({
      ok: false,
      reason: 'branch-kept'
    })
    expect(deletions(cli)).toEqual([])
  })
})

describe('Aufräumen: vorher geprüft, nichts geändert', () => {
  it.each([
    ['inzwischen offene Änderungen', { status: DIRTY }, 'changed'],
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

  it('eine Session arbeitet darin', async () => {
    const cli = mergedGit()
    const guard = guardOf([{ ...NOTHING, sessions: 1 }])
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), guard)).toEqual({
      ok: false,
      reason: 'running'
    })
    expect(guard.holds).toHaveBeenCalledWith(WORKTREE)
    expect(guard.end).not.toHaveBeenCalled()
    expect(changes(cli)).toEqual([])
  })

  it('der Hauptordner steht nicht auf der Basis (Q39): kein `unmerged` erst nach dem Klick', async () => {
    const cli = mergedGit()
    const memory = memoryOf({ [WORKTREE]: { owner: { kind: 'none' }, base: 'develop', commitsOn: BRANCH } })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memory, notRunning)).toEqual({
      ok: false,
      reason: 'base-elsewhere'
    })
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

  it('nach dem Zeitlimit kein branch -d: Der Ordner kann halb gelöscht sein; der Plan bleibt für „Erneut versuchen“', async () => {
    const cli = mergedGit({ removeWorktree: { reason: 'timeout' } })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), notRunning)).toEqual({
      ok: false,
      reason: 'timeout',
      pending: { branch: BRANCH, squash: false, tip: MAIN_HEAD }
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
      reason: 'branch-kept',
      keptBranch: { branch: BRANCH, squash: false, tip: MAIN_HEAD }
    })
    expect(memory.removedOf('/repo')).toEqual([WORKTREE])
  })

  it("verweigert branch -d mit einer Zeile, nennt es Git's erste Zeile", async () => {
    const cli = mergedGit({
      deleteBranch: { stdout: '', stderr: "error: the branch 'x' is not fully merged\nhint: …", exitCode: 1 }
    })
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), notRunning)).toMatchObject({
      reason: 'branch-kept',
      gitMessage: "error: the branch 'x' is not fully merged"
    })
  })
})

describe('Aufräumen: freie Sessions (Q38)', () => {
  const FREE: WorktreeHolds = { ending: [sid('frei')], sessions: 0, terminals: 0 }

  it('beendet die bestätigten freien Sessions vor dem ersten Schritt, sieht frisch nach und räumt auf', async () => {
    const cli = mergedGit()
    const guard = guardOf([FREE, NOTHING], ['frei'])
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), guard)).toEqual({ ok: true })
    expect(guard.end).toHaveBeenCalledWith(sid('frei'))
    expect(changes(cli)).toEqual(['unlockWorktree', 'removeWorktree', 'deleteBranch'])
  })

  it('eine freie Session, die die Rückfrage nicht nannte, beendet es nicht: `running`', async () => {
    const cli = mergedGit()
    const guard = guardOf([FREE], [])
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), guard)).toEqual({
      ok: false,
      reason: 'running'
    })
    expect(guard.end).not.toHaveBeenCalled()
    expect(changes(cli)).toEqual([])
  })

  it('arbeitet die Session inzwischen, endet sie nicht: `running`, nichts entfernt', async () => {
    const cli = mergedGit()
    const guard = guardOf([FREE], ['frei'], 'working')
    const memory = memoryOf()
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memory, guard)).toEqual({
      ok: false,
      reason: 'running'
    })
    expect(changes(cli)).toEqual([])
    expect(memory.removedOf('/repo')).toEqual([])
  })

  it('scheitert das Beenden, sagt es das: `stop-failed`, nichts entfernt', async () => {
    const cli = mergedGit()
    const guard = guardOf([FREE], ['frei'], 'failed')
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), guard)).toEqual({
      ok: false,
      reason: 'stop-failed'
    })
    expect(changes(cli)).toEqual([])
  })

  it('wartet, bis die beendete Session nicht mehr läuft, erst dann `worktree remove`', async () => {
    const cli = mergedGit()
    const guard = guardOf([FREE, FREE, FREE, NOTHING], ['frei'])
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), guard)).toEqual({ ok: true })
    expect(guard.wait).toHaveBeenCalledTimes(2)
  })

  it('hält nach dem Beenden wieder etwas, bleibt alles stehen', async () => {
    const cli = mergedGit()
    const guard = guardOf([FREE, { ...NOTHING, sessions: 1 }], ['frei'])
    expect(await cleanUpWorktree('/repo', WORKTREE, sourcesOf(cli), memoryOf(), guard)).toEqual({
      ok: false,
      reason: 'running'
    })
    expect(changes(cli)).toEqual([])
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

  it('scheitert das zweite Entsperren, sperrt Minimap das erste wieder; kein prune', async () => {
    const SECOND_OWN = '/repo.worktrees/board-10'
    const both = [
      { path: GONE_OWN, branch: 'minimap/board/09-x', locked: true },
      { path: SECOND_OWN, branch: 'minimap/board/10-y', locked: true }
    ]
    const cli = fakeGitCli({
      listWorktrees: listing(both),
      unlockWorktree: (_repo: string, path: string) => gitOutput('', path === SECOND_OWN ? 128 : 0),
      lockWorktree: gitOutput('')
    })
    const remembered = memoryOf({
      [GONE_OWN]: { owner: { kind: 'none' }, base: 'main' },
      [SECOND_OWN]: { owner: { kind: 'none' }, base: 'main' }
    })
    expect(await removeEntries('/repo', [GONE_OWN, SECOND_OWN], sourcesOf(cli), remembered)).toEqual({
      ok: false,
      reason: 'git'
    })
    expect(changes(cli)).toEqual(['unlockWorktree', 'unlockWorktree', 'lockWorktree'])
    expect(cli.calls.find(({ command }) => command === 'lockWorktree')?.args).toEqual(['/repo', GONE_OWN])
    expect(remembered.removedOf('/repo')).toEqual([])
  })

  it('verweigert Git prune, sperrt Minimap wieder, was sie entsperrt hat', async () => {
    const cli = fakeGitCli({
      listWorktrees: listing(entries),
      unlockWorktree: gitOutput(''),
      lockWorktree: gitOutput(''),
      pruneWorktrees: gitOutput('', 1)
    })
    await removeEntries('/repo', [GONE_OWN, GONE_FOREIGN], sourcesOf(cli), memory())
    expect(changes(cli)).toEqual(['unlockWorktree', 'pruneWorktrees', 'lockWorktree'])
  })

  it('Git vor 2.31: lässt prune einen Eintrag stehen, ist das kein Erfolg; der eigene wird trotzdem entsperrt', async () => {
    // Ohne `locked` in der Liste; der eigene ist in Wahrheit gesperrt, `prune` lässt ihn stehen.
    const unreported = entries.map(({ locked: _locked, ...entry }) => entry)
    const cli = fakeGitCli({
      listWorktrees: listing(unreported),
      unlockWorktree: gitOutput('', 128),
      pruneWorktrees: gitOutput('')
    })
    const remembered = memory()
    const result = await removeEntries('/repo', [GONE_OWN, GONE_FOREIGN, LOCKED_FOREIGN], sourcesOf(cli), remembered)
    expect(result).toEqual({ ok: false, reason: 'kept' })
    expect(cli.calls.find(({ command }) => command === 'unlockWorktree')?.args).toEqual(['/repo', GONE_OWN])
    expect(remembered.removedOf('/repo')).toEqual([])
  })

  it('sagt Git nach prune nichts Lesbares, gilt nichts als entfernt, und das Ergebnis sagt es', async () => {
    let pruned = false
    const cli = fakeGitCli({
      listWorktrees: () => (pruned ? ({ reason: 'failed' } as GitRun) : listing(entries)),
      unlockWorktree: gitOutput(''),
      pruneWorktrees: () => {
        pruned = true
        return gitOutput('')
      }
    })
    const remembered = memory()
    expect(await removeEntries('/repo', [GONE_OWN, GONE_FOREIGN], sourcesOf(cli), remembered)).toEqual({
      ok: false,
      reason: 'unconfirmed'
    })
    expect(remembered.removedOf('/repo')).toEqual([])
  })

  it('verweigert Git prune, gilt nichts als entfernt', async () => {
    const remembered = memory()
    expect(
      await removeEntries('/repo', [GONE_OWN, GONE_FOREIGN], sourcesOf(pruningGit(gitOutput('', 1))), remembered)
    ).toEqual({ ok: false, reason: 'git' })
    expect(remembered.removedOf('/repo')).toEqual([])
  })
})
