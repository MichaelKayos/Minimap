import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it } from 'vitest'
import { useWorktreeCommitsStore } from '@src/renderer/src/stores/worktree-commits'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi } from '@tests/unit/fake-api'

const HASH = 'a'.repeat(40)
const answer = (body: string) => ({ ok: true as const, body, files: [], fileCount: 0 })

let api: ReturnType<typeof createFakeApi>
beforeEach(() => {
  api = useFakeApi(createFakeApi())
  setActivePinia(createPinia())
})

it('eine Antwort von vor dem Wechsel des Worktrees zählt nicht mehr', async () => {
  const store = useWorktreeCommitsStore()
  let finish = (_value: ReturnType<typeof answer>): void => undefined
  api.worktrees.worktreeCommit.mockReturnValueOnce(new Promise((resolve) => (finish = resolve)))
  const first = store.toggle('/w/a', HASH)
  expect(store.reads.get(HASH)).toEqual({ kind: 'reading' })
  store.reset()
  expect([store.opened.size, store.reads.size]).toEqual([0, 0])
  api.worktrees.worktreeCommit.mockResolvedValueOnce(answer('neu'))
  await store.toggle('/w/b', HASH)
  finish(answer('alt'))
  await first
  expect(store.reads.get(HASH)).toMatchObject({ kind: 'read', commit: { body: 'neu' } })
})

it('zu- und wieder aufgeklappt, während es liest, fragt nur einmal', async () => {
  const store = useWorktreeCommitsStore()
  api.worktrees.worktreeCommit.mockReturnValue(new Promise(() => {}))
  void store.toggle('/w/a', HASH)
  void store.toggle('/w/a', HASH)
  expect(store.opened.has(HASH)).toBe(false)
  void store.toggle('/w/a', HASH)
  expect(store.opened.has(HASH)).toBe(true)
  expect(api.worktrees.worktreeCommit).toHaveBeenCalledTimes(1)
})
