import { jsonWorktrees } from '@src/main/adapters/app-data/worktree-profile'
import { describe, expect, it, vi } from 'vitest'
import { createHalfCreated, discardIncomplete } from '@src/main/git/incomplete-worktree'
import { createWorktreeMemory } from '@src/main/git/worktree-memory'
import type { AppData } from '@src/main/ports/app-data'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { folders, listing } from './worktree-watch-fakes'

/** Den halb angelegten Worktree verwerfen (worktree-management/17, Q42): mit --force und branch -D, nur frisch geprüft. */
const WORKTREE = '/repo.worktrees/session-7f3a'
const BRANCH = 'minimap/session-7f3a'

function memoryOf(worktrees: Record<string, object> = { [WORKTREE]: { owner: { kind: 'none' }, base: 'main' } }) {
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

function halfGit(answers: Parameters<typeof fakeGitCli>[0] = {}) {
  return fakeGitCli({
    listWorktrees: listing([{ path: WORKTREE, branch: BRANCH, locked: true }]),
    countCommits: gitOutput('0\n'),
    unlockWorktree: gitOutput(''),
    lockWorktree: gitOutput(''),
    forceRemoveWorktree: gitOutput(''),
    forceDeleteBranch: gitOutput(''),
    ...answers
  })
}

/** Nichts war je darin: keine Session, keine Shell, kein Start. */
const unused = async () => false

function half() {
  const known = createHalfCreated('posix')
  known.add('/repo', WORKTREE)
  return known
}

const changes = (cli: ReturnType<typeof fakeGitCli>) =>
  cli.calls
    .map(({ command }) => command)
    .filter((command) =>
      [
        'unlockWorktree',
        'lockWorktree',
        'removeWorktree',
        'forceRemoveWorktree',
        'deleteBranch',
        'forceDeleteBranch'
      ].includes(command)
    )

describe('discardIncomplete', () => {
  it('halb, eigen, ohne Commits: entsperrt, entfernt mit --force, löscht den Branch mit -D, merkt ihn als entfernt', async () => {
    const cli = halfGit()
    const memory = memoryOf()
    const known = half()
    expect(await discardIncomplete('/repo', WORKTREE, sourcesOf(cli), memory, known, unused)).toEqual({ ok: true })
    expect(changes(cli)).toEqual(['unlockWorktree', 'forceRemoveWorktree', 'forceDeleteBranch'])
    expect(cli.calls.find(({ command }) => command === 'countCommits')?.args).toEqual(['/repo', 'main', BRANCH])
    expect(memory.removedOf('/repo')).toEqual([WORKTREE])
    expect(known.has('/repo', WORKTREE)).toBe(false)
  })

  it('nicht in diesem Lauf halb angelegt: nichts, auch kein --force', async () => {
    const cli = halfGit()
    expect(
      await discardIncomplete('/repo', WORKTREE, sourcesOf(cli), memoryOf(), createHalfCreated('posix'), unused)
    ).toEqual({
      ok: false,
      reason: 'not-incomplete'
    })
    expect(changes(cli)).toEqual([])
  })

  it('nicht als eigener gemerkt (keine Basis): nichts', async () => {
    const cli = halfGit()
    expect(await discardIncomplete('/repo', WORKTREE, sourcesOf(cli), memoryOf({}), half(), unused)).toEqual({
      ok: false,
      reason: 'not-incomplete'
    })
    expect(changes(cli)).toEqual([])
  })

  it('eine Session oder Shell war darin: nichts, auch kein --force; gefragt nach dem Ordner, wie Git ihn nennt', async () => {
    const cli = halfGit()
    const used = vi.fn(async () => true)
    expect(await discardIncomplete('/repo', WORKTREE, sourcesOf(cli), memoryOf(), half(), used)).toEqual({
      ok: false,
      reason: 'used'
    })
    expect(used).toHaveBeenCalledWith(WORKTREE)
    expect(changes(cli)).toEqual([])
  })

  it('der Branch hat eigene Commits: nichts', async () => {
    const cli = halfGit({ countCommits: gitOutput('1\n') })
    expect(await discardIncomplete('/repo', WORKTREE, sourcesOf(cli), memoryOf(), half(), unused)).toEqual({
      ok: false,
      reason: 'ahead'
    })
    expect(changes(cli)).toEqual([])
  })

  it('Git nennt keine Zahl: nichts', async () => {
    const cli = halfGit({ countCommits: gitOutput('', 128) })
    expect(await discardIncomplete('/repo', WORKTREE, sourcesOf(cli), memoryOf(), half(), unused)).toEqual({
      ok: false,
      reason: 'git'
    })
    expect(changes(cli)).toEqual([])
  })

  it('Git kennt ihn nicht mehr: unknown', async () => {
    const cli = halfGit({ listWorktrees: listing([]) })
    expect(await discardIncomplete('/repo', WORKTREE, sourcesOf(cli), memoryOf(), half(), unused)).toEqual({
      ok: false,
      reason: 'unknown'
    })
  })

  it("verweigert Git auch mit --force, sperrt es wieder und nennt Git's Zeile", async () => {
    const cli = halfGit({ forceRemoveWorktree: { stdout: '', stderr: 'fatal: nein\n', exitCode: 128 } })
    expect(await discardIncomplete('/repo', WORKTREE, sourcesOf(cli), memoryOf(), half(), unused)).toEqual({
      ok: false,
      reason: 'remove-refused',
      gitMessage: 'fatal: nein'
    })
    expect(changes(cli)).toEqual(['unlockWorktree', 'forceRemoveWorktree', 'lockWorktree'])
  })

  it('bleibt der Branch, ist der Ordner trotzdem weg: branch-kept', async () => {
    const cli = halfGit({ forceDeleteBranch: gitOutput('', 1) })
    const memory = memoryOf()
    expect(await discardIncomplete('/repo', WORKTREE, sourcesOf(cli), memory, half(), unused)).toEqual({
      ok: false,
      reason: 'branch-kept'
    })
    expect(memory.removedOf('/repo')).toEqual([WORKTREE])
  })
})
