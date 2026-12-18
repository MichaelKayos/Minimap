import { effectScope, nextTick, reactive } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it } from 'vitest'
import { useWorktreeReview } from '@src/renderer/src/composables/use-worktree-review'
import type { WorktreeDetails } from '@src/shared/git/worktree-details'
import { git } from '@src/shared/contract/git'
import { useFakeApi } from '@tests/unit/api-module'
import { createFakeApi } from '@tests/unit/fake-api'

const view = {
  binary: false,
  hunks: [{ header: '@@ -1 +1 @@', lines: [{ kind: 'added' as const, old: null, new: 1, text: 'neu' }] }]
}
const details = (fields: Partial<WorktreeDetails> = {}): WorktreeDetails => ({
  head: 'c'.repeat(40),
  ahead: 1,
  commits: [],
  files: [{ path: 'a.ts', from: null, change: 'modified', added: 1, deleted: 0 }],
  fileCount: 1,
  uncommitted: [{ path: 'b.ts', from: null, change: 'modified', staging: 'unstaged' }],
  ...fields
})
let api: ReturnType<typeof createFakeApi>
let stop: () => void
function setup(input: Parameters<typeof useWorktreeReview>[0]) {
  const props = reactive(input)
  const scope = effectScope()
  const review = scope.run(() => useWorktreeReview(props))!
  stop = () => scope.stop()
  return { props, review }
}
beforeEach(() => {
  api = useFakeApi(createFakeApi())
  api.answer(git.reviewDiff, () => view)
  api.answer(git.worktreeText, () => ({ text: 'neu\n' }))
})
afterEach(() => stop?.())

it('liest committete und offene Dateien und lädt Diff und Inhalt der gewählten Datei', async () => {
  const { review } = setup({ worktree: '/w', details: details() })
  await flushPromises()
  expect(review.files.value.map((file) => file.path + ':' + file.source)).toEqual(['a.ts:committed', 'b.ts:open'])
  expect(review.head.value).toBe('cccccccc')
  expect(api.git.reviewDiff).toHaveBeenCalledWith({ path: '/w', file: 'a.ts', source: 'committed' })
  expect(review.view.value).toEqual(view)
  expect(review.content.value).toBe('neu\n')
  review.index.value = 1
  await flushPromises()
  expect(api.git.reviewDiff).toHaveBeenLastCalledWith({ path: '/w', file: 'b.ts', source: 'open' })
})

it('beginnt bei der übergebenen Datei', async () => {
  const { review } = setup({ worktree: '/w', details: details(), initial: { path: 'b.ts', source: 'open' } })
  await flushPromises()
  expect(review.current.value?.path).toBe('b.ts')
})

it('nennt einen Grund statt einer Liste bei unbekanntem Worktree, unbekannter Basis und fehlender Datei', async () => {
  api.answer(git.worktreeDetails, () => ({ ok: false, reason: 'unknown' }))
  const unknown = setup({ worktree: '/w' }).review
  await flushPromises()
  expect(unknown.reason.value).toBe('unknown-worktree')
  stop()
  const base = setup({ worktree: '/w', details: details({ files: null, uncommitted: null }) }).review
  await flushPromises()
  expect(base.reason.value).toBe('unknown-base')
  stop()
  const missing = setup({ worktree: '/w', details: details(), initial: { path: 'weg.ts', source: 'open' } }).review
  await flushPromises()
  expect(missing.reason.value).toBe('unreadable')
  expect(missing.files.value).toEqual([])
})

it('zeigt eine gelöschte Datei ohne Dateiansicht und liest ihren Inhalt nicht', async () => {
  const removed = details({
    files: [{ path: 'alt.ts', from: null, change: 'deleted', added: 0, deleted: 3 }],
    uncommitted: []
  })
  const { review } = setup({ worktree: '/w', details: removed })
  await flushPromises()
  review.fileMode.value = true
  await nextTick()
  expect(review.showFile.value).toBe(false)
  expect(api.git.worktreeText).not.toHaveBeenCalled()
})
