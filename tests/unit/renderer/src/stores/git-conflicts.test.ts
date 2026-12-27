import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import { sid } from '@tests/fakes/session-id'
import type { GitAction } from '@src/shared/git/git-actions'
import type { WorkingChange, WorkingState } from '@src/shared/git/working-changes'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useGitCheckoutStore } from '@src/renderer/src/stores/git-checkout'
import { useGitConflictsStore } from '@src/renderer/src/stores/git-conflicts'
import { useGitSyncStore } from '@src/renderer/src/stores/git-sync'
import { useGitWorkingStore } from '@src/renderer/src/stores/git-working'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

let api: FakeApi

const change = (path: string, kind: WorkingChange['change'] = 'conflict'): WorkingChange => ({
  path,
  from: null,
  change: kind,
  staging: 'unstaged',
  staged: null,
  unstaged: null
})

const workingState = (overrides: Partial<WorkingState> = {}): WorkingState => ({
  head: 'a'.repeat(40),
  branch: 'main',
  upstream: 'origin/main',
  changes: [],
  ...overrides
})

beforeEach(async () => {
  api = fakeApi()
  setActivePinia(createPinia())
  api.gitActions.run.mockResolvedValue({ ok: true })
  api.gitActions.sessionsInFolder.mockResolvedValue([])
  api.gitBar.workingState.mockResolvedValue({ ok: true, ...workingState() })
  api.gitBar.history.mockResolvedValue({ ok: true, line: [], more: false })
  api.gitBar.syncInfo.mockResolvedValue({ ok: true, fetchedAt: 1_796_900_000_000, remotes: ['origin'] })
  useGitCheckoutStore().checkout = { changes: 0, conflicts: 0, ahead: 2, behind: 3, operation: null }
  await useGitWorkingStore().load()
})

const actions = (): GitAction[] => api.gitActions.run.mock.calls.map(([{ action }]) => action)

describe('useGitConflictsStore (git-integration/09)', () => {
  it('handleDiverged fragt nach Mergen/Rebasen/Abbrechen und führt pullMode ohne zweite Session-Rückfrage aus (I8)', async () => {
    const sync = useGitSyncStore()
    const conflicts = useGitConflictsStore()
    const confirm = vi.spyOn(useDialogsStore(), 'confirm')
    sync.setDivergedHandler(conflicts.handleDiverged)

    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'diverged' })
    const pending = sync.pull()
    await flushPromises()

    expect(conflicts.diverged).toEqual({ branch: 'main', upstream: 'origin/main', ahead: 2, behind: 3 })
    conflicts.chooseDiverged('merge')
    expect(await pending).toBe(true)
    expect(conflicts.diverged).toBeUndefined()
    expect(actions()).toEqual([
      { kind: 'pull', mode: 'ff-only' },
      { kind: 'pull', mode: 'merge' }
    ])
    expect(confirm).not.toHaveBeenCalled()
  })

  it('handleDiverged setzt bei conflict keinen Fehler in sync.failure, wohl aber bei failed, und bricht sauber ab', async () => {
    const sync = useGitSyncStore()
    const conflicts = useGitConflictsStore()

    const cancelled = conflicts.handleDiverged()
    await flushPromises()
    conflicts.cancelDiverged()
    expect(await cancelled).toBe(false)
    expect(actions()).toEqual([])

    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'conflict' })
    const conflicted = conflicts.handleDiverged()
    await flushPromises()
    conflicts.chooseDiverged('rebase')
    expect(await conflicted).toBe(false)
    expect(sync.failure).toBeUndefined()

    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'failed', gitMessage: 'fatal: error' })
    const failed = conflicts.handleDiverged()
    await flushPromises()
    conflicts.chooseDiverged('merge')
    expect(await failed).toBe(false)
    expect(sync.failure).toEqual({
      action: { kind: 'pull', mode: 'merge' },
      reason: 'failed',
      gitMessage: 'fatal: error'
    })
  })

  it('abort fragt destruktiv mit laufenden Sessions nach und führt merge/rebase --abort erst nach Bestätigung aus (I4, I9)', async () => {
    const conflicts = useGitConflictsStore()
    const dialogs = useDialogsStore()
    api.gitActions.sessionsInFolder.mockResolvedValue([{ id: sid('s1'), title: 'Agent 1', status: 'running' }])

    const declined = conflicts.abort('merge', 2)
    await flushPromises()
    expect(dialogs.question).toMatchObject({
      title: 'Merge abbrechen?',
      action: 'Merge abbrechen',
      destructive: true
    })
    expect(dialogs.question?.body).toContain('Agent 1')
    dialogs.answer(false)
    expect(await declined).toBe(false)
    expect(actions()).toEqual([])

    const accepted = conflicts.abort('rebase', 0)
    await flushPromises()
    expect(dialogs.question?.title).toBe('Rebase abbrechen?')
    expect(dialogs.question?.body).toContain('verloren')
    dialogs.answer(true)
    expect(await accepted).toBe(true)
    expect(actions()).toEqual([{ kind: 'abort', operation: 'rebase' }])
    expect(api.gitBar.workingState).toHaveBeenCalled()
    expect(api.gitBar.history).toHaveBeenCalled()
  })

  it('abort merkt einen Fehler als Wort, wenn git scheitert', async () => {
    const conflicts = useGitConflictsStore()
    const dialogs = useDialogsStore()
    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'failed', gitMessage: 'locked' })

    const pending = conflicts.abort('merge', 1)
    await flushPromises()
    dialogs.answer(true)
    expect(await pending).toBe(false)
    expect(conflicts.failure).toEqual({ step: 'abort', reason: 'failed', gitMessage: 'locked' })
  })

  it('continueOperation sperrt bei offenen Konflikten und überlässt die Rückfrage vor --continue dem Hauptprozess (I4, I9)', async () => {
    const conflicts = useGitConflictsStore()
    const dialogs = useDialogsStore()

    expect(await conflicts.continueOperation('merge', 1)).toBe(false)
    expect(actions()).toEqual([])

    api.gitActions.sessionsInFolder.mockResolvedValue([{ id: sid('s2'), title: 'Reviewer', status: 'running' }])
    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'cancelled' })
    const declined = conflicts.continueOperation('rebase', 0)
    await flushPromises()
    expect(dialogs.question).toBeUndefined()
    expect(await declined).toBe(false)
    expect(conflicts.failure).toBeUndefined()
    expect(actions()).toEqual([{ kind: 'continue', operation: 'rebase' }])
    expect(await conflicts.continueOperation('merge', 0)).toBe(true)
    expect(api.gitActions.sessionsInFolder).toHaveBeenCalledTimes(2)
    expect(actions()).toEqual([
      { kind: 'continue', operation: 'rebase' },
      { kind: 'continue', operation: 'merge' }
    ])
    expect(api.gitBar.syncInfo).toHaveBeenCalled()
  })

  it('solveWithClaude startet eine Session im Hauptordner mit allen Konfliktdateien (I9)', async () => {
    const conflicts = useGitConflictsStore()
    const newSession = useNewSessionStore()
    const start = vi.spyOn(newSession, 'startNewSession').mockResolvedValue()

    expect(await conflicts.solveWithClaude('merge', workingState())).toBe(false)
    expect(start).not.toHaveBeenCalled()

    const stateWithConflicts = workingState({
      changes: [change('src/a.ts', 'conflict'), change('src/b.ts', 'modified'), change('docs/c.md', 'conflict')]
    })
    expect(await conflicts.solveWithClaude('merge', stateWithConflicts)).toBe(true)
    expect(start).toHaveBeenCalledTimes(1)
    expect(start).toHaveBeenCalledWith(
      expect.objectContaining({
        folder: '',
        name: 'Konflikte lösen',
        prompt: expect.stringContaining('src/a.ts')
      })
    )
    const prompt = start.mock.calls[0]![0]!.prompt
    expect(prompt).toContain('docs/c.md')
    expect(prompt).not.toContain('src/b.ts')
  })
})
