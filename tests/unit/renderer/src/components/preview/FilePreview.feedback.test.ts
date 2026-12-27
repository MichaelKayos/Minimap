import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import FilePreview from '@src/renderer/src/components/preview/FilePreview.vue'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { createReviewAnchor } from '@src/renderer/src/preview/review-anchor'
import { createFakeApi } from '@tests/unit/fake-api'
import type { ReviewNote } from '@src/shared/review-notes'

vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: (done: (job: unknown, result: unknown) => void) => ({
    render: async (job: { text: string }) => done(job, await renderMarkdownFile(job.text, 'de')),
    close: vi.fn()
  })
}))
const path = 'Plan.md'
const source = '# Plan\n\nVor **Fluss** und Ort.\n\nZweiter *Absatz* danach.'
const id = 'afe05ba6-06e1-4cc7-9050-d5f128545740'

async function open(notes: ReviewNote[] = [], documentText = source) {
  const api = createFakeApi()
  api.preview.reviewNotes.mockImplementation(async () => ({
    notes: notes.map((note) => ({ note, version: 'v1' })),
    invalid: 0
  }))
  const mounted = mountWithApp(FilePreview, {
    props: { pane: 'p1', path },
    api,
    attach: true,
    stubs: { teleport: false }
  })
  api.emit('preview.update', {
    slot: 'p1',
    path,
    preview: { kind: 'text', text: documentText, hash: 'v1', truncated: false }
  })
  await flushPromises()
  await vi.waitFor(() => expect(mounted.wrapper.find('article').exists()).toBe(true), { timeout: 10000 })
  const article = mounted.wrapper.get('article').element
  async function select() {
    window
      .getSelection()!
      .setBaseAndExtent(article.querySelector('strong')!.firstChild!, 0, article.querySelector('em')!.firstChild!, 6)
    document.dispatchEvent(new Event('selectionchange'))
    await flushPromises()
    document.querySelector<HTMLButtonElement>('.add-review')!.click()
    await flushPromises()
  }
  return { ...mounted, select, notes }
}

it('bricht ohne Schreiben ab, fragt vor der ersten Speicherung und verankert den ganzen Markdown-Ausschnitt', async () => {
  const { wrapper, api, select, notes } = await open()
  await select()
  expect(wrapper.get<HTMLSelectElement>('.review-form select').element.value).toBe('comment')
  await wrapper.get('.review-cancel').trigger('click')
  expect(api.preview.saveReviewNote).not.toHaveBeenCalled()
  await select()
  await wrapper.get('.review-form select').setValue('question')
  await wrapper.get('.review-form textarea').setValue('Welcher Fluss?')
  await wrapper.get('.review-form form').trigger('submit')
  const editing = useEditingStore()
  await vi.waitFor(() => expect(editing.asking?.detail).toContain('Git'), { timeout: 10000 })
  editing.asking!.resolve('cancel')
  await flushPromises()
  expect(api.preview.saveReviewNote).not.toHaveBeenCalled()
  api.preview.saveReviewNote.mockImplementation(async (change) => {
    if (change.action !== 'create') return { reason: 'failed' }
    const note: ReviewNote = { id, body: change.body, path, kind: 'question', status: 'open', anchor: change.anchor }
    notes.push(note)
    return { note, version: 'v1' }
  })
  await wrapper.get('.review-form form').trigger('submit')
  await vi.waitFor(() => expect(editing.asking).toBeDefined())
  editing.asking!.resolve('save')
  await vi.waitFor(() => expect(api.preview.saveReviewNote).toHaveBeenCalledOnce())
  expect(notes[0]?.anchor).toMatchObject({ quote: '**Fluss** und Ort.\n\nZweiter *Absatz*', startLine: 3, endLine: 5 })
  expect(wrapper.get('.review-card').text()).toContain('Welcher Fluss?')
  expect(api.preview.save).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('erhält beide überlappenden Zitate und bietet den Rücksprung an', async () => {
  async function note(quote: string, key: string) {
    const start = source.indexOf(quote)
    const anchor = await createReviewAnchor(source, {
      start,
      end: start + quote.length,
      startLine: 3,
      endLine: 3,
      quote
    })
    return { id: key, path, body: quote, kind: 'comment' as const, status: 'open' as const, anchor }
  }
  const { wrapper } = await open([await note('**Fluss**', id), await note('Fluss** und Ort', id.slice(0, -1) + '1')])
  await vi.waitFor(() => expect(document.querySelector('.review-pin')).not.toBeNull(), { timeout: 10000 })
  const pin = document.querySelector<HTMLButtonElement>('.review-pin')!
  expect(pin.dataset['count']).toBe('2')
  pin.click()
  await flushPromises()
  expect(wrapper.get('.review-card').text()).toContain('Fluss')
  await wrapper.get('.next-review').trigger('click')
  expect(wrapper.get('.review-card').text()).toContain('und Ort')
  await wrapper.get('.jump-review').trigger('click')
  await flushPromises()
  expect(document.activeElement).toBe(pin)
  wrapper.unmount()
})

it('öffnet beim Rücksprung zur Rückmeldung alle umgebenden Details', async () => {
  const nested =
    '<details><summary>Außen</summary>\n\n<details><summary>Innen</summary>\n\nFundstelle\n\n</details>\n\n</details>'
  const quote = 'Fundstelle'
  const start = nested.indexOf(quote)
  const anchor = await createReviewAnchor(nested, { start, end: start + quote.length, startLine: 5, endLine: 5, quote })
  const { wrapper } = await open([{ id, path, body: quote, kind: 'comment', status: 'open', anchor }], nested)
  await vi.waitFor(() => expect(document.querySelector('.review-pin')).not.toBeNull(), { timeout: 10000 })
  const pin = document.querySelector<HTMLButtonElement>('.review-pin')!
  pin.click()
  await flushPromises()
  await wrapper.get('.jump-review').trigger('click')
  await flushPromises()
  expect(wrapper.findAll<HTMLDetailsElement>('article details').map((item) => item.element.open)).toEqual([true, true])
  expect(document.activeElement).toBe(pin)
  wrapper.unmount()
})

it('öffnet überlappende Rückmeldungen am Klickpunkt und respektiert Textauswahl und Links', async () => {
  const quote = 'Fluss'
  const start = source.indexOf(quote)
  const anchor = await createReviewAnchor(source, { start, end: start + quote.length, startLine: 3, endLine: 3, quote })
  const { wrapper } = await open(
    ['Erste', 'Zweite'].map((body, i) => ({
      id: id.slice(0, -1) + i,
      path,
      body,
      kind: 'comment',
      status: 'open',
      anchor
    }))
  )
  const rect = new DOMRect(10, 20, 40, 18)
  const rects = vi
    .spyOn(Range.prototype, 'getClientRects')
    .mockReturnValue(Object.assign([rect], { item: (i: number) => (i === 0 ? rect : null) }))
  const selection = window.getSelection()!
  try {
    await vi.waitFor(() => expect(document.querySelector('.review-pin')).not.toBeNull(), { timeout: 10000 })
    const text = wrapper.get('article strong')
    const click = () => text.trigger('click', { clientX: 20, clientY: 25 })
    selection.setBaseAndExtent(text.element.firstChild!, 0, text.element.firstChild!, 2)
    await click()
    expect(wrapper.find('.review-card').exists()).toBe(false)
    selection.removeAllRanges()
    const link = document.createElement('a')
    text.element.after(link)
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, clientX: 20, clientY: 25 }))
    await text.trigger('click', { clientX: 0, clientY: 0 })
    expect(wrapper.find('.review-card').exists()).toBe(false)
    await click()
    expect(wrapper.get('.review-card').text()).toContain('Erste')
    await click()
    expect(wrapper.get('.review-card').text()).toContain('Zweite')
  } finally {
    selection.removeAllRanges()
    rects.mockRestore()
    wrapper.unmount()
  }
})
