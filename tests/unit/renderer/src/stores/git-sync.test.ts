import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { GitAction } from '@src/shared/git/git-actions'
import type { WorkingState } from '@src/shared/git/working-changes'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useGitSyncStore } from '@src/renderer/src/stores/git-sync'
import { useGitWorkingStore } from '@src/renderer/src/stores/git-working'

vi.mock('@src/renderer/src/errors/report-error', () => ({ reportError: vi.fn() }))

let api: FakeApi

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
  await useGitWorkingStore().load()
})

const actions = (): GitAction[] => api.gitActions.run.mock.calls.map(([{ action }]) => action)

describe('useGitSyncStore (git-integration/08)', () => {
  it('lädt Stand des letzten Fetch und Remotes ohne git-Aktion', async () => {
    const sync = useGitSyncStore()
    await sync.loadSyncInfo()
    expect(sync.fetchedAt).toBe(1_796_900_000_000)
    expect(sync.remotes).toEqual(['origin'])
    expect(api.gitActions.run).not.toHaveBeenCalled()
  })

  it('fetch läuft ohne Session-Rückfrage und frischt die Leiste danach auf', async () => {
    const sync = useGitSyncStore()
    const confirm = vi.spyOn(useDialogsStore(), 'confirm')
    expect(await sync.fetch()).toBe(true)
    expect(actions()).toEqual([{ kind: 'fetch' }])
    expect(confirm).not.toHaveBeenCalled()
    expect(api.gitBar.syncInfo).toHaveBeenCalled()
    expect(api.gitBar.history).toHaveBeenCalled()
  })

  it('pull nutzt ff-only und überlässt die Freigabe dem Hauptprozess (I4, I8)', async () => {
    const sync = useGitSyncStore()
    const dialogs = useDialogsStore()
    api.gitActions.sessionsInFolder.mockResolvedValue([
      { id: 's1' as never, title: 'Feature bauen', status: 'running' }
    ])
    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'cancelled' })
    const pending = sync.pull()
    await flushPromises()
    expect(dialogs.question).toBeUndefined()
    expect(await pending).toBe(false)
    expect(sync.failure).toBeUndefined()
    expect(actions()).toEqual([{ kind: 'pull', mode: 'ff-only' }])
    expect(await sync.pull()).toBe(true)
    expect(api.gitActions.sessionsInFolder).toHaveBeenCalledTimes(2)
    expect(actions()).toEqual([
      { kind: 'pull', mode: 'ff-only' },
      { kind: 'pull', mode: 'ff-only' }
    ])
  })

  it('pull bei diverged zeigt den Grund oder ruft die Nahtstelle für Ticket 09 auf', async () => {
    const sync = useGitSyncStore()
    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'diverged' })
    expect(await sync.pull()).toBe(false)
    expect(sync.failure).toMatchObject({ reason: 'diverged' })

    const onDiverged = vi.fn(async () => true)
    sync.setDivergedHandler(onDiverged)
    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'diverged' })
    expect(await sync.pull()).toBe(true)
    expect(onDiverged).toHaveBeenCalledTimes(1)
  })

  it('erster Push ohne Upstream nutzt push-upstream direkt bei einem Remote und fragt bei mehreren (I14)', async () => {
    api.gitBar.workingState.mockResolvedValue({ ok: true, ...workingState({ branch: 'feat', upstream: null }) })
    await useGitWorkingStore().load()
    const sync = useGitSyncStore()
    await sync.loadSyncInfo()

    expect(await sync.push()).toBe(true)
    expect(actions()).toEqual([{ kind: 'push-upstream', remote: 'origin', branch: 'feat' }])

    api.gitBar.syncInfo.mockResolvedValue({ ok: true, fetchedAt: null, remotes: ['upstream', 'origin'] })
    await sync.loadSyncInfo()
    const pending = sync.push()
    await flushPromises()
    expect(sync.remotePicker).toMatchObject({ branch: 'feat', remotes: ['upstream', 'origin'], preferred: 'origin' })
    sync.chooseRemote('upstream')
    expect(await pending).toBe(true)
    expect(actions().at(-1)).toEqual({ kind: 'push-upstream', remote: 'upstream', branch: 'feat' })

    const cancelled = sync.push()
    await flushPromises()
    sync.cancelRemote()
    expect(await cancelled).toBe(false)
    expect(actions()).toHaveLength(2)
  })

  it('ein abgewiesener Push bleibt abgewiesen, auch wenn sich der Branch ändert', async () => {
    const sync = useGitSyncStore()
    const dialogs = useDialogsStore()
    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'rejected', gitMessage: 'non-fast-forward' })
    api.gitBar.workingState.mockResolvedValueOnce({
      ok: true,
      ...workingState(),
      branch: 'feature',
      upstream: 'origin/feature'
    })
    await useGitWorkingStore().load()
    const pending = sync.push()
    await flushPromises()
    expect(dialogs.question).toBeUndefined()
    expect(await pending).toBe(false)
    expect(sync.failure).toMatchObject({ reason: 'rejected', gitMessage: 'non-fast-forward' })
    expect(actions()).toEqual([{ kind: 'push' }])
  })

  it('merkt commitKept, wenn ein Push nach „Commit & Push“ scheitert', async () => {
    const sync = useGitSyncStore()
    api.gitActions.run.mockResolvedValueOnce({ ok: false, reason: 'failed', gitMessage: 'network error' })
    expect(await sync.push({ afterCommit: true })).toBe(false)
    expect(sync.failure).toMatchObject({ reason: 'failed', commitKept: true, gitMessage: 'network error' })
  })
})

it('D31 verlangt ein einzelnes Ziel und übernimmt nur die ausdrückliche Auswahl', async () => {
  const sync = useGitSyncStore()
  const review = {
    branch: 'main',
    head: 'a'.repeat(40),
    stamp: 'b'.repeat(64),
    location: 'c'.repeat(64),
    push: { remote: 'origin', target: '', endpoint: 'd'.repeat(64), choices: ['main', 'stable'] }
  }
  api.gitBar.workingState.mockResolvedValue({ ok: true, ...workingState({ review }) })
  await useGitWorkingStore().load()
  const cancel = sync.push()
  expect(sync.remotePicker).toMatchObject({ remotes: ['origin/main', 'origin/stable'], preferred: '', target: true })
  sync.cancelRemote()
  expect(await cancel).toBe(false)
  expect(actions()).toEqual([])
  const job = sync.push()
  sync.chooseRemote('origin/stable')
  expect(await job).toBe(true)
  expect(actions()).toMatchObject([{ kind: 'push', source: { push: { remote: 'origin', target: 'stable' } } }])
})

it('D31 nutzt beim ersten Push die geprüften Namen, nennt fehlende Ziele und fragt auch bei einem Remote', async () => {
  const sync = useGitSyncStore()
  const review = {
    branch: 'main',
    head: 'a'.repeat(40),
    stamp: 'b'.repeat(64),
    location: 'c'.repeat(64),
    chooseRemote: true as const
  }
  await sync.firstPush('main', { ...review, firstTargets: [] })
  expect(sync.failure?.reason).toBe('no-destination')
  const job = sync.firstPush('main', {
    ...review,
    firstTargets: [{ remote: 'eingebunden', targets: ['main', 'anderer'] }]
  })
  expect(sync.remotePicker?.preferred).toBe('')
  sync.chooseRemote('eingebunden')
  await flushPromises()
  expect(sync.remotePicker?.remotes).toEqual(['eingebunden/main', 'eingebunden/anderer'])
  sync.chooseRemote('eingebunden/anderer')
  expect(await job).toMatchObject({ remote: 'eingebunden', source: { firstTarget: 'anderer' } })
})
