import { flushPromises } from '@vue/test-utils'
import { it, expect, vi } from 'vitest'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { createReviewAnchor } from '@src/renderer/src/preview/review-anchor'
import { open, text } from './file-preview.testutil'
import { worker } from './file-preview-worker.testutil'

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)
const path = 'Plan.md'
const id = 'afe05ba6-06e1-4cc7-9050-d5f128545740'
async function setup(current: string) {
  const anchor = await createReviewAnchor('Pegel', { quote: 'Pegel', start: 0, end: 5, startLine: 1, endLine: 1 })
  const note = { id, path, kind: 'question' as const, status: 'open' as const, body: 'Welcher Pegel?', anchor }
  worker.html = () => '<p>Pegel</p>'
  const view = await open(text(current), {
    path,
    api: { preview: { reviewNotes: async () => ({ notes: [{ note, version: 'v1' }], invalid: 0 }) } }
  })
  await vi.waitFor(() => expect(view.wrapper.find('.review-anchors').exists()).toBe(true), { timeout: 10000 })
  await view.wrapper.get('.review-anchors').trigger('click')
  return { ...view, note }
}

it('schreibt bei mehreren Treffern erst nach Auswahl den bestätigten Anker', async () => {
  const { api, wrapper, note } = await setup('Pegel\n\nPegel')
  expect(wrapper.findAll('.assign-review')).toHaveLength(2)
  expect(api.preview.saveReviewNote).not.toHaveBeenCalled()
  const editing = useEditingStore()
  api.preview.saveReviewNote.mockResolvedValue({ note, version: 'v2' })
  await wrapper.findAll('.assign-review')[1]!.trigger('click')
  await vi.waitFor(() => expect(editing.asking).toBeDefined())
  editing.asking!.resolve('save')
  await flushPromises()
  expect(api.preview.saveReviewNote).toHaveBeenCalledWith(
    expect.objectContaining({
      action: 'reanchor',
      version: 'v1',
      path,
      id,
      anchor: expect.objectContaining({ quote: 'Pegel', startLine: 3, offset: 7 })
    })
  )
  expect(api.preview.save).not.toHaveBeenCalled()
})

it('zeigt ein gelöschtes Zitat mit der ursprünglichen Rückmeldung ohne automatische Änderung', async () => {
  const { wrapper, api } = await setup('Entfernt')
  const dialog = wrapper.get('dialog')
  expect(dialog.text()).toContain('Pegel')
  expect(dialog.text()).toContain('Welcher Pegel?')
  expect(dialog.find('.assign-review').exists()).toBe(false)
  expect(api.preview.saveReviewNote).not.toHaveBeenCalled()
})
