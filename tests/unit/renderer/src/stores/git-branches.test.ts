import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import type { LocalBranch, RemoteBranchInfo } from '@src/shared/git/branches'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useGitBranchesStore } from '@src/renderer/src/stores/git-branches'
import { useGitWorkingStore } from '@src/renderer/src/stores/git-working'
import { useViewStore } from '@src/renderer/src/stores/view'
import { sid } from '@tests/fakes/session-id'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'

const HASH = 'a'.repeat(40)

const localBranch = (overrides: Partial<LocalBranch> & { name: string }): LocalBranch => ({
  current: false,
  upstream: null,
  ahead: 0,
  behind: 0,
  time: 1_700_000_000_000,
  worktree: null,
  ...overrides
})

const remoteBranch = (overrides: Partial<RemoteBranchInfo> & { name: string }): RemoteBranchInfo => ({
  time: 1_700_000_000_000,
  author: 'Ada',
  subject: 'Init',
  ...overrides
})

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
  api.gitBar.branches.mockResolvedValue({
    ok: true,
    local: [localBranch({ name: 'main', current: true, upstream: 'origin/main' }), localBranch({ name: 'feature/a' })],
    remote: [remoteBranch({ name: 'main' }), remoteBranch({ name: 'feature/remote' })],
    defaultRemote: 'main'
  })
  api.gitBar.workingState.mockResolvedValue({
    ok: true,
    head: HASH,
    branch: 'main',
    upstream: 'origin/main',
    changes: []
  })
  api.gitBar.history.mockResolvedValue({ ok: true, line: [], more: false })
  api.gitBar.stashes.mockResolvedValue({ ok: true, stashes: [] })
  api.gitBar.syncInfo.mockResolvedValue({ ok: true, fetchedAt: null, remotes: ['origin'] })
  api.gitActions.sessionsInFolder.mockResolvedValue([])
  api.gitActions.run.mockResolvedValue({ ok: true })
})

describe('Branch-Store der Git-Leiste (git-integration/11)', () => {
  it('lädt lokale und Remote-Branches samt Standard-Branch', async () => {
    const store = useGitBranchesStore()
    await store.load()
    expect(store.read.kind).toBe('read')
    if (store.read.kind !== 'read') return
    expect(store.read.info.defaultRemote).toBe('main')
    expect(store.read.info.local.map((b) => b.name)).toEqual(['main', 'feature/a'])
    expect(store.read.info.remote.map((b) => b.name)).toEqual(['main', 'feature/remote'])
  })

  it('wechselt direkt ohne Rückfrage, wenn keine Sessions laufen und nichts stört', async () => {
    const store = useGitBranchesStore()
    const result = await store.switchBranch('feature/a')
    expect(result).toEqual({ ok: true })
    expect(api.gitActions.run).toHaveBeenCalledWith({
      requestId: 1,
      action: { kind: 'switch', branch: 'feature/a' }
    })
  })

  it('überlässt die einzige Freigabe beim Wechsel dem Hauptprozess (I4)', async () => {
    api.gitActions.sessionsInFolder.mockResolvedValueOnce([{ id: sid('s1'), title: 'Leiste bauen', status: 'running' }])
    const store = useGitBranchesStore()
    const dialogs = useDialogsStore()

    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'cancelled' })
    const pending = store.switchBranch('feature/a')
    await flushPromises()
    expect(dialogs.question).toBeUndefined()
    expect(await pending).toEqual({ ok: false, reason: 'cancelled' })
    expect(api.gitActions.sessionsInFolder).toHaveBeenCalledOnce()
    expect(api.gitActions.run).toHaveBeenCalledExactlyOnceWith({
      requestId: 1,
      action: { kind: 'switch', branch: 'feature/a' }
    })
  })

  it('fragt bei local-changes nach „Stashen & wechseln“, stasht mit Branch-Name und wechselt (I11, I24)', async () => {
    const working = useGitWorkingStore()
    await working.load()
    api.gitActions.run
      .mockResolvedValueOnce({ ok: false, reason: 'local-changes' })
      .mockResolvedValueOnce({ ok: true })
      .mockResolvedValueOnce({ ok: true })

    const store = useGitBranchesStore()
    const dialogs = useDialogsStore()

    const pending = store.switchBranch('feature/a')
    await flushPromises()
    expect(dialogs.question?.action).toBe('Stashen & wechseln')
    expect(dialogs.question?.body).toContain('main')
    dialogs.answer(true)

    expect(await pending).toEqual({ ok: true })
    expect(api.gitActions.run.mock.calls.map(([{ action }]) => action)).toEqual([
      { kind: 'switch', branch: 'feature/a' },
      { kind: 'stash-push', message: 'Minimap: Wechsel von main' },
      { kind: 'switch', branch: 'feature/a' }
    ])
  })

  it('bietet beim Zurückwechseln an, den zugehörigen Wechsel-Stash wieder anzuwenden (I11)', async () => {
    api.gitBar.stashes.mockResolvedValue({
      ok: true,
      stashes: [
        {
          index: 0,
          hash: HASH,
          untracked: null,
          branch: 'main',
          proof: 'a'.repeat(64),
          message: 'Minimap: Wechsel von main',
          time: 1_700_000_000_000
        }
      ]
    })

    const store = useGitBranchesStore()
    const dialogs = useDialogsStore()

    const pending = store.switchBranch('main')
    await flushPromises()
    expect(dialogs.question?.title).toBe('Stash wieder anwenden?')
    expect(dialogs.question?.action).toBe('Anwenden und entfernen')
    dialogs.answer(true)

    expect(await pending).toEqual({ ok: true })
    expect(api.gitActions.run.mock.calls.map(([{ action }]) => action)).toEqual([
      { kind: 'switch', branch: 'main' },
      { kind: 'stash-pop', proof: 'a'.repeat(64), index: 0, hash: HASH }
    ])
  })

  it('legt einen neuen Branch an und wechselt dorthin', async () => {
    const store = useGitBranchesStore()
    store.openNewBranch()
    expect(store.newBranchOpen).toBe(true)

    expect(await store.createBranch('  feature/neu  ')).toEqual({ ok: true })
    expect(store.newBranchOpen).toBe(false)
    expect(api.gitActions.run).toHaveBeenCalledWith({
      requestId: 1,
      action: { kind: 'create-branch', branch: 'feature/neu' }
    })
  })

  it('löscht einen lokalen Branch mit -d und bietet bei not-merged -D nach deutlicher Rückfrage an (I5, I19)', async () => {
    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'not-merged' }).mockResolvedValueOnce({ ok: true })

    const store = useGitBranchesStore()
    const dialogs = useDialogsStore()
    const target = localBranch({ name: 'feature/unmerged' })

    const pending = store.deleteBranch(target)
    await flushPromises()
    expect(dialogs.question?.destructive).toBe(true)
    dialogs.answer(true)

    await flushPromises()
    expect(dialogs.question?.title).toContain('nicht zusammengeführt')
    expect(dialogs.question?.action).toBe('Trotzdem löschen (-D)')
    expect(dialogs.question?.destructive).toBe(true)
    dialogs.answer(true)

    expect(await pending).toEqual({ ok: true })
    expect(api.gitActions.run.mock.calls.map(([{ action }]) => action)).toEqual([
      { kind: 'delete-branch', branch: 'feature/unmerged' },
      { kind: 'delete-branch', branch: 'feature/unmerged', force: true }
    ])
  })

  it('sperrt das Löschen des ausgecheckten Branches und eines Branches in einem Worktree', async () => {
    const store = useGitBranchesStore()
    expect(await store.deleteBranch(localBranch({ name: 'main', current: true }))).toEqual({
      ok: false,
      reason: 'refused'
    })
    expect(await store.deleteBranch(localBranch({ name: 'wt', worktree: 'alpha' }))).toEqual({
      ok: false,
      reason: 'refused'
    })
    expect(api.gitActions.run).not.toHaveBeenCalled()
  })

  it('checkt einen Remote-Branch mit track aus, ohne den Remote zu ändern', async () => {
    const store = useGitBranchesStore()
    await store.load()

    expect(await store.checkoutRemote('feature/remote')).toEqual({ ok: true })
    expect(api.gitActions.run).toHaveBeenCalledWith({
      requestId: 1,
      action: { kind: 'track', remote: 'origin', branch: 'feature/remote' }
    })

    expect(api.gitActions.run).toHaveBeenCalledTimes(1)
  })

  it('öffnet die Remote-Branches im Feld und lädt nach Fetch neu', async () => {
    const store = useGitBranchesStore()
    const view = useViewStore()

    store.openRemoteBranches()
    await flushPromises()
    expect(view.panes.some((pane) => pane.content?.kind === 'gitRemoteBranches')).toBe(true)

    api.gitBar.branches.mockClear()
    expect(await store.fetchRemote()).toBe(true)
    expect(api.gitActions.run).toHaveBeenCalledWith({ requestId: 1, action: { kind: 'fetch' } })
    expect(api.gitBar.branches).toHaveBeenCalledTimes(1)
  })
})
