/** Abgleich und Details im Fenster (azure-devops/12): abbrechbar, und keiner sperrt die übrigen PRs. */
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { pullRequests } from '@src/shared/contract/pull-requests'
import type { PrInspection, PrResult, PrSnapshot, PullRequest } from '@src/shared/pull-requests'
import { usePullRequestsStore } from '@src/renderer/src/stores/pull-requests'
import { deferred } from '@tests/support/deferred'
import { fakeApi } from '../../../api-module'

const snapshot = (revision: number): PrSnapshot => ({ items: [], revision, syncedAt: null, invalid: 0, login: null })
const info: PrInspection = { head: 'a', base: 'b', dirty: false, diff: '', commits: [], checks: [], comments: [] }
/** Nur lokal, noch bei keiner Plattform. */
const local: PullRequest = {
  ...{ id: 'lokal', title: 'CSV', description: '', stage: null, assignees: [], branch: 'feature/csv', base: 'main' },
  ...{ worktree: null, contextId: null, platform: null, merged: false, closed: false, blockers: [], tickets: [] },
  ...{ favorite: false, notes: [], approval: null, local: true }
}

function setup() {
  const api = fakeApi()
  const synced = deferred<PrResult<PrSnapshot>>()
  const cancel = vi.fn(() => undefined)
  const inspect = vi.fn(
    (_input: { id: string; call?: number; local?: boolean }): Promise<PrResult<PrInspection>> => new Promise(() => {})
  )
  api.answer(pullRequests.sync, () => synced.promise)
  api.answer(pullRequests.cancel, cancel)
  api.answer(pullRequests.inspect, inspect)
  api.answer(pullRequests.change, () => ({ value: snapshot(2) }))
  const store = usePullRequestsStore()
  store.snapshot = snapshot(1)
  return { api, store, synced, cancel, inspect }
}
beforeEach(() => setActivePinia(createPinia()))

it('ändert während des Abgleichs weiter und übernimmt danach dessen Stand', async () => {
  const { store, synced } = setup()
  const sync = store.sync()
  expect(store.syncing).toBe(true)
  expect(await store.change({ kind: 'favorite', id: 'a' })).toBe(true)
  expect(store.snapshot?.revision).toBe(2)
  synced.resolve({ value: snapshot(3) })
  await sync
  expect(store.snapshot?.revision).toBe(3)
  expect(store.syncing).toBe(false)
})
it('zeigt einen eigenen Abbruch nicht als Problem, einen veralteten Stand schon', async () => {
  const { api, store, synced, cancel } = setup()
  const sync = store.sync()
  store.cancelSync()
  expect(cancel).toHaveBeenCalledWith({ read: 'sync' })
  synced.resolve({ reason: 'cancelled' })
  await sync
  expect(store.problem).toBeUndefined()
  api.answer(pullRequests.sync, () => ({ reason: 'stale' }))
  await store.sync()
  expect(store.problem).toBe('stale')
})
it('bricht den Abruf der Details beim Wechsel des PRs ab', async () => {
  const { store, cancel, inspect } = setup()
  store.open('eins')
  void store.inspect()
  expect(cancel).not.toHaveBeenCalled()
  store.open('zwei')
  expect(cancel).toHaveBeenCalledExactlyOnceWith({ read: 'inspect', call: inspect.mock.calls[0]?.[0].call })
  inspect.mockResolvedValueOnce({ value: info })
  await store.inspect()
  await flushPromises()
  expect(store.inspection).toEqual(info)
})
it.each([
  ['azure-devops', [undefined, true]],
  ['github', [undefined]]
] as const)(
  'zeigt einen unveröffentlichten PR bei %s: erst lokal, wo das Konto dauern kann',
  async (platform, asked) => {
    const { store, inspect } = setup()
    store.snapshot = { ...snapshot(1), platform, items: [local] }
    inspect.mockImplementation(async (input) => (input.local ? { value: info } : new Promise(() => {})))
    store.open(local.id)
    void store.inspect()
    await flushPromises()
    expect(inspect.mock.calls.map(([input]) => input.local).toSorted()).toEqual([...asked].toSorted())
    expect(store.inspection).toEqual(asked.length > 1 ? info : undefined)
    expect(store.inspecting).toBe(true)
    store.cancelInspection()
    expect(store.inspection).toEqual(asked.length > 1 ? info : undefined)
  }
)
it('lässt eine Liste, die beim Ändern noch unterwegs war, den neuen Stand nicht überschreiben', async () => {
  const { api, store } = setup()
  const listed = deferred<PrResult<PrSnapshot>>()
  const changed = deferred<PrResult<PrSnapshot>>()
  api.answer(pullRequests.list, () => listed.promise)
  api.answer(pullRequests.change, () => changed.promise)
  const change = store.change({ kind: 'favorite', id: 'a' })
  const load = store.load()
  changed.resolve({ value: snapshot(2) })
  await change
  listed.resolve({ value: snapshot(1) })
  await load
  expect(store.snapshot?.revision).toBe(2)
  expect(store.loading).toBe(false)
})
