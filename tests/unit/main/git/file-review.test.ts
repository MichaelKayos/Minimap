import { fileReviews } from '@src/main/adapters/app-data/file-review'
import { it, expect, vi } from 'vitest'
import { fakeAppData, memoryAppData } from '@tests/fakes/app-data'
import { acceptedReview } from '@src/main/git/file-review'
import { reviewPatch } from '@src/main/git/review-diff'
it('trennt die lokale Dateiprüfung nach Umgebung, Ticket und Worktree', () => {
  const state = { accepted: [], position: null }
  const store = fileReviews(memoryAppData().appData)
  const key = { ticket: 'a', worktree: '/wt' }
  expect(store.save('/one', { ...key, state })).toBe(true)
  expect(store.read('/one', key)).toEqual(state)
  expect(store.read('/two', key)).toBeNull()
  expect(store.read('/one', { ...key, ticket: 'b' })).toBeNull()
  expect(store.read('/one', { ...key, worktree: '/other' })).toBeNull()
})
it('bindet auch ein fehlendes Zeilenende in die Version ein', () => {
  const patch = '@@ -1 +1 @@\n-x\n+y\n'
  expect(reviewPatch(patch)).not.toEqual(reviewPatch(patch + '\\ No newline at end of file\n'))
})
it('meldet eine nicht lesbare Datei oder einen kaputten Eintrag als nicht verfügbar statt als leer', async () => {
  const key = { ticket: 'a', worktree: '/wt' }
  const broken = fakeAppData({ read: () => ({ ok: false, reason: 'io' }) })
  expect(fileReviews(broken).read('/one', key)).toEqual({ reason: 'unavailable' })
  const { appData } = memoryAppData({
    'file-reviews.json': { [JSON.stringify(['/one', 'a', '/wt'])]: { accepted: 1 } }
  })
  expect(fileReviews(appData).read('/one', key)).toEqual({ reason: 'unavailable' })
  expect(await acceptedReview(fileReviews(appData)).accepted('/one', key)).toEqual({ reason: 'unavailable' })
  expect(await acceptedReview(fileReviews(memoryAppData().appData)).accepted('/one', key)).toEqual({ value: [] })
})
it('schreibt nicht über eine Datei, die sich nicht lesen lässt', () => {
  const setKey = vi.fn(() => ({ ok: true }) as const)
  const data = fakeAppData({ read: () => ({ ok: false, reason: 'unsupported-version' }), setKey })
  const state = { accepted: [], position: null }
  expect(fileReviews(data).save('/one', { ticket: 'a', worktree: '/wt', state })).toBe(false)
  expect(setKey).not.toHaveBeenCalled()
})
