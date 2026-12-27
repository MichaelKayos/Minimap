import { flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import { ref, shallowRef, effectScope } from 'vue'
import type { ReviewNote } from '@src/shared/review-notes'
import { useReviewFilter } from '@src/renderer/src/composables/use-review-filter'
import { open, text } from './file-preview.testutil'
import { worker } from './file-preview-worker.testutil'

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)
const path = 'Plan.md'
function row(n: number, kind: ReviewNote['kind'], status: ReviewNote['status'] = 'open') {
  const note: ReviewNote = {
    id: 'efe05ba6-06e1-4cc7-9050-d5f12854574' + n,
    path,
    body: 'Rückmeldung ' + n,
    kind,
    status
  }
  return { note, version: 'v' + n }
}
const notes = [row(1, 'question'), row(2, 'comment'), row(3, 'change', 'review'), row(4, 'problem', 'done')]
async function view(items = notes) {
  worker.html = () => '<p>Plan</p>'
  const mounted = await open(text('Plan'), {
    path,
    api: { preview: { reviewNotes: async () => ({ notes: items, invalid: 0 }) } }
  })
  await mounted.wrapper.get('.review-toggle').trigger('click')
  await flushPromises()
  return mounted
}

describe('Rückmeldungen in der rechten Leiste', () => {
  it('bietet die leere Ansicht auch ohne Überschriften im schmalen Feld als Dialog an', async () => {
    const { wrapper } = await view([])
    expect(wrapper.get('dialog.review-dialog').text()).toContain('Keine Rückmeldungen')
    expect(wrapper.find('.review-card').exists()).toBe(false)
    expect(wrapper.get('.select-open').attributes('disabled')).toBeDefined()
    await wrapper.get('dialog.review-dialog').trigger('cancel')
    expect(wrapper.find('.review-dialog').exists()).toBe(false)
  })

  it('zählt offene Punkte und lässt nur sichtbare offene Punkte auswählen', async () => {
    const { wrapper } = await view()
    expect(wrapper.get('.review-toggle').text()).toContain('2')
    expect(wrapper.findAll('.review-card')).toHaveLength(4)
    expect(wrapper.findAll('.pick-note')).toHaveLength(2)
    await wrapper.get('.select-open').trigger('click')
    expect(wrapper.get('.selected-count').text()).toContain('2')
    await wrapper.get('.kind-filter').setValue('question')
    expect(wrapper.findAll('.review-card')).toHaveLength(1)
    expect(wrapper.get('.selected-count').text()).toContain('1')
    await wrapper.get('.kind-filter').setValue('all')
    expect(wrapper.get('.selected-count').text()).toContain('1')
    await wrapper.get('.status-filter').setValue('done')
    expect(wrapper.get('.selected-count').text()).toContain('0')
    expect(wrapper.findAll('.pick-note')).toHaveLength(0)
    await wrapper.get('.kind-filter').setValue('question')
    expect(wrapper.get('.review-empty').text()).toContain('Filter')
  })

  it('entfernt erledigte, veränderte und ausgefilterte Punkte dauerhaft aus der Übergabe', () => {
    const scope = effectScope()
    const source = shallowRef(notes)
    const failed = ref(false)
    const busy = ref(false)
    const loading = ref(false)
    const filter = scope.run(() => useReviewFilter({ notes: source, failed, busy, loading }))!
    filter.toggleAll()
    expect(filter.selected.value).toEqual(notes.slice(0, 2))
    source.value = [row(1, 'question', 'done'), { ...row(2, 'comment'), version: 'aktualisiert' }]
    expect(filter.selected.value).toEqual([])
    source.value = notes
    expect(filter.selected.value).toEqual([])
    filter.toggle(notes[0]!)
    filter.toggle(notes[3]!)
    expect(filter.selected.value).toEqual([notes[0]])
    loading.value = true
    expect(filter.selected.value).toEqual([])
    loading.value = false
    busy.value = true
    expect(filter.selected.value).toEqual([])
    busy.value = false
    failed.value = true
    expect(filter.selected.value).toEqual([])
    failed.value = false
    expect(filter.selected.value).toEqual([])
    scope.stop()
  })
})
