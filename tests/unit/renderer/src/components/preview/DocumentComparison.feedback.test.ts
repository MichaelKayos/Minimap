import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { createReviewAnchor } from '@src/renderer/src/preview/review-anchor'
import DocumentComparison from '@src/renderer/src/components/preview/DocumentComparison.vue'
import type { LocalVersion } from '@src/shared/markdown-history'
import type { ReviewNote } from '@src/shared/review-notes'

const path = 'Plan.md'
const id = '91dcaaad-82ac-45e8-b56b-f049aa624aa4'
const base = 'Erster Text\nGleich\nAlte Aussage'
const text = 'Neuer Text\nGleich\nNeue Aussage'

async function open(withNotes = true) {
  const api = createFakeApi()
  const version: LocalVersion = {
    path,
    kind: 'handoff',
    at: 10,
    bytes: base.length,
    id: crypto.randomUUID(),
    name: null,
    ...(withNotes && {
      notes: [
        { id, version: 'v1' },
        { id: crypto.randomUUID(), version: 'v3' }
      ]
    })
  }
  api.preview.markdownHistory.mockResolvedValue({ entries: [version], text: base })
  const anchor = await createReviewAnchor(base, {
    start: base.indexOf('Alte'),
    end: base.length,
    quote: 'Alte Aussage',
    startLine: 3,
    endLine: 3
  })
  let note: ReviewNote = { id, kind: 'change', status: 'review', path, body: 'Bitte überarbeiten', anchor }
  api.preview.reviewNotes.mockImplementation(async () => ({
    notes: [
      { note, version: 'v2' },
      { note: { ...note, id: crypto.randomUUID(), body: 'Andere Rückmeldung' }, version: 'v1' }
    ],
    invalid: 0
  }))
  api.preview.saveReviewNote.mockImplementation(async (change) => {
    if (change.action !== 'status') return { reason: 'failed' }
    note = { ...note, status: change.status }
    return { note, version: 'v3' }
  })
  const { wrapper } = mountWithApp(DocumentComparison, {
    props: { path, text, diskHash: 'h2', opening: undefined },
    api
  })
  await wrapper.get('.choose-base').setValue('handoff')
  await flushPromises()
  return { wrapper, api }
}
it('zeigt nur die übergebenen Notizen, kennzeichnet neuere oder fehlende Fassungen und springt zur Änderung', async () => {
  const { wrapper, api } = await open()
  const feedback = wrapper.get('.handoff-feedback')
  expect(feedback.text()).toContain('Bitte überarbeiten')
  expect(feedback.text()).not.toContain('Andere Rückmeldung')
  expect(feedback.find('.note-updated').exists()).toBe(true)
  expect(feedback.find('.note-missing').exists()).toBe(true)
  await vi.waitFor(() => expect(feedback.find('.jump-review').exists()).toBe(true), { timeout: 10000 })
  await feedback.get('.jump-review').trigger('click')
  expect(wrapper.get('.comparison-current ins').text()).toContain('Neue Aussage')
  await wrapper.get('.review-one').trigger('click')
  await flushPromises()
  expect(feedback.text()).toContain('Zur Prüfung')
  expect(api.preview.saveReviewNote).not.toHaveBeenCalled()
  expect(api.preview.save).not.toHaveBeenCalled()
  const editing = useEditingStore()
  await feedback.get('.update-review').trigger('click')
  await vi.waitFor(() => expect(editing.asking).toBeDefined())
  editing.asking!.resolve('save')
  await flushPromises()
  expect(feedback.text()).toContain('Erledigt')
  await feedback.get('.update-review').trigger('click')
  await flushPromises()
  expect(feedback.text()).toContain('Offen')
  expect(api.preview.save).not.toHaveBeenCalled()
  wrapper.unmount()
})
it('verknüpft bei einem alten Übergabestand ohne IDs keine fremden Notizen', async () => {
  const { wrapper, api } = await open(false)
  expect(wrapper.find('.handoff-feedback').exists()).toBe(false)
  expect(api.preview.reviewNotes).not.toHaveBeenCalled()
  wrapper.unmount()
})
it('lässt „Zu Zeile“ beim Statuswechsel stehen, damit „Status ändern“ nicht unter dem Zeiger springt', async () => {
  const { wrapper } = await open()
  const feedback = wrapper.get('.handoff-feedback')
  await vi.waitFor(() => expect(feedback.find('.jump-review').exists()).toBe(true), { timeout: 10000 })
  const editing = useEditingStore()
  await feedback.get('.update-review').trigger('click')
  await vi.waitFor(() => expect(editing.asking).toBeDefined())
  editing.asking!.resolve('save')
  await flushPromises()
  expect(feedback.text()).toContain('Erledigt')
  expect(feedback.find('.jump-review').exists()).toBe(true)
  wrapper.unmount()
})
