import { flushPromises } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { documentDiff } from '@src/renderer/src/preview/document-diff'
import { reviewText, revertChange } from '@src/renderer/src/preview/review-change'
import { open, text } from './file-preview.testutil'

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)
const path = 'Plan.md'
const original = 'Alt\nGleich\nFrüher'
const current = 'Aktuell\nGleich\nHeute'
async function compare() {
  const view = await open(text(original, 'h1'), { path })
  const { api, wrapper, send } = view
  api.preview.markdownHistory.mockResolvedValue({ entries: [] })
  await send(text(current, 'h2'))
  await wrapper.get('.document-history').trigger('click')
  await vi.dynamicImportSettled()
  await wrapper.get('.compare-document').trigger('click')
  await vi.dynamicImportSettled()
  await flushPromises()
  return view
}

it('übernimmt bei der Einzelprüfung nur den gewählten Unterschied in die lokale Prüfung', async () => {
  const { wrapper, api } = await compare()
  await wrapper.get('.review-one').trigger('click')
  await flushPromises()
  expect(api.preview.markdownHistory).toHaveBeenLastCalledWith(
    expect.objectContaining({ action: 'checkpoint', kind: 'review', path, text: 'Aktuell\nGleich\nFrüher' })
  )
  expect(api.preview.save).not.toHaveBeenCalled()
  expect(api.preview.writeMarkdownDraft).not.toHaveBeenCalled()
  await wrapper.get('.review-all').trigger('click')
  await flushPromises()
  expect(api.preview.markdownHistory).toHaveBeenLastCalledWith(
    expect.objectContaining({ action: 'checkpoint', kind: 'review', path, text: current })
  )
  expect(api.preview.save).not.toHaveBeenCalled()
})

it('überprüft die Datei erneut und nimmt genau einen Unterschied als Entwurf zurück', async () => {
  const { wrapper, api } = await compare()
  api.preview.markdownCurrent.mockResolvedValue(true)
  await wrapper.get('.revert-one').trigger('click')
  await flushPromises()
  expect(api.preview.markdownCurrent).toHaveBeenCalledWith({ path, expectedHash: 'h2' })
  expect(api.preview.writeMarkdownDraft).toHaveBeenCalledWith(
    expect.objectContaining({ draft: expect.objectContaining({ text: 'Alt\nGleich\nHeute' }) })
  )
  expect(api.preview.save).not.toHaveBeenCalled()
  await wrapper.get('.undo-revert').trigger('click')
  await flushPromises()
  expect(wrapper.find('.file-preview .dirty').exists()).toBe(false)
  expect(api.preview.markdownCurrent).toHaveBeenCalledTimes(2)
})

it('verweigert die Rücknahme, wenn sich der Datenträger oder der angezeigte Text inzwischen geändert hat', async () => {
  const { wrapper, api, send } = await compare()
  api.preview.markdownCurrent.mockResolvedValue(false)
  await wrapper.get('.revert-one').trigger('click')
  await flushPromises()
  expect(wrapper.find('.review-problem').exists()).toBe(true)
  let allow!: (ok: boolean) => void
  api.preview.markdownCurrent.mockReturnValue(
    new Promise((resolve) => {
      allow = resolve
    })
  )
  await wrapper.get('.revert-one').trigger('click')
  await send(text('Neue Fassung', 'h3'))
  allow(true)
  await flushPromises()
  expect(api.preview.writeMarkdownDraft).not.toHaveBeenCalled()
  expect(api.preview.save).not.toHaveBeenCalled()
})

it('schreibt einen Kommentar erst nach der bestehenden Projektfreigabe mit Zitat', async () => {
  const { wrapper, api } = await compare()
  const editing = useEditingStore()
  api.preview.saveReviewNote.mockResolvedValue({ reason: 'denied' })
  await wrapper.get('.review-comment').trigger('click')
  await wrapper.get('.comment-text').setValue('Bitte prüfen.')
  await wrapper.get('.comment-form').trigger('submit')
  await vi.waitFor(() => expect(editing.asking).toBeDefined())
  expect(api.preview.saveReviewNote).not.toHaveBeenCalled()
  editing.asking!.resolve('save')
  await flushPromises()
  expect(api.preview.saveReviewNote).toHaveBeenCalledWith(
    expect.objectContaining({
      action: 'create',
      kind: 'comment',
      path,
      body: 'Bitte prüfen.',
      anchor: expect.objectContaining({ quote: 'Aktuell', startLine: 1 })
    })
  )
})

it('verarbeitet eine Verschiebung als Einheit und erhält andere Ergänzungen', () => {
  const base = 'Erster\nVerschoben\nEins\nZwei\nDrei'
  const diff = documentDiff(base, 'Erster\nEins\nZwei\nVerschoben\nDrei\nExtra')
  const moved = diff.changes.find((change) => change.kind === 'moved')!
  expect(revertChange(diff, moved)).toBe(base + '\nExtra')
  expect(reviewText(diff, moved)).toBe('Erster\nEins\nZwei\nVerschoben\nDrei')
})
