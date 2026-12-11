import { describe, expect, it, vi } from 'vitest'
import { createWorktreeRemoval } from '@src/main/git/worktree-removal'
import { createWorktreeMemory } from '@src/main/git/worktree-memory'
import type { AppData } from '@src/main/ports/app-data'
import { fakeGitCli, gitOutput } from '../../../fakes/git-cli'
import { CLEAN, folders, listing } from './worktree-watch-fakes'

/** Entfernen mit dem Nachsehen danach: offene Shells zählen wie Sessions, beim halben Worktree nicht (worktree-management/17, 22). */
const WORKTREE = '/repo.worktrees/session-7f3a'
const BRANCH = 'minimap/session-7f3a'

function setup(shellFolders: string[]) {
  const cli = fakeGitCli({
    listWorktrees: listing([{ path: WORKTREE, branch: BRANCH, locked: true }]),
    status: CLEAN,
    countCommits: gitOutput('0\n'),
    unlockWorktree: gitOutput(''),
    removeWorktree: gitOutput(''),
    forceRemoveWorktree: gitOutput(''),
    forceDeleteBranch: gitOutput('')
  })
  const appData = {
    read: () => ({ '/repo': { [WORKTREE]: { owner: { kind: 'none' }, base: 'main' } } }),
    setKey: vi.fn(),
    update: vi.fn()
  } as unknown as AppData
  const memory = createWorktreeMemory(appData, { error: vi.fn() }, 'posix')
  const changed = vi.fn()
  const sources = { cli, files: folders('/repo', WORKTREE), platform: 'posix' as const, log: { error: vi.fn() } }
  const activity = {
    sessions: { environmentSessions: async () => [] },
    terminals: { isStartingIn: () => false, isResuming: () => false, shellFolders: () => shellFolders }
  }
  return { cli, changed, activity, removal: createWorktreeRemoval(sources, memory, changed) }
}

describe('createWorktreeRemoval', () => {
  it('„Worktree entfernen …“ verweigert bei offener Shell im Worktree mit `running`', async () => {
    const { cli, changed, activity, removal } = setup([`${WORKTREE}/src`])
    expect(await removal.removeWorktree('/repo', WORKTREE, activity)).toEqual({ ok: false, reason: 'running' })
    expect(cli.calls.some(({ command }) => command === 'removeWorktree')).toBe(false)
    expect(changed).not.toHaveBeenCalled()
  })

  it('ohne Shell entfernt es und die Beobachter sehen nach', async () => {
    const { changed, activity, removal } = setup([])
    expect(await removal.removeWorktree('/repo', WORKTREE, activity)).toEqual({ ok: true })
    expect(changed).toHaveBeenCalledWith('/repo')
  })

  it('den halben Worktree verwirft es nur, wenn das Anlegen ihn eben als unvollständig meldete', async () => {
    const { changed, removal } = setup([])
    expect(await removal.discardIncomplete('/repo', WORKTREE)).toEqual({ ok: false, reason: 'not-incomplete' })
    removal.noteCreated('/repo', { reason: 'incomplete', worktree: WORKTREE })
    expect(await removal.discardIncomplete('/repo', WORKTREE)).toEqual({ ok: true })
    expect(changed).toHaveBeenCalledWith('/repo')
  })
})
