import { describe, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { undo } from '@codemirror/commands'
import { mountWithApp } from '@tests/unit/mount'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import FilePreview from '@src/renderer/src/components/preview/FilePreview.vue'
import { sourceEditor, text } from './file-preview.testutil'

vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: (done: (job: unknown, result: unknown) => void) => ({
    render: async (job: { text: string }) => done(job, await renderMarkdownFile(job.text, 'de')),
    close: vi.fn()
  })
}))
const source = '---\ntitle: Plan\n---\n- [X] Gleich\n  - [ ] Gleich\n- [ ] Gleich\n\n1. [x] Ende'
const boxes = 'article .task-list-item-checkbox'
async function open(options: { readOnly?: boolean; truncated?: boolean } = {}) {
  const path = 'Plan.md'
  const { wrapper, api } = mountWithApp(FilePreview, {
    props: { pane: 'p1', path },
    attach: true,
    stubs: { teleport: false }
  })
  const update = (value: string, hash: string) =>
    api.emit('preview.update', { slot: 'p1', path, preview: { ...text(value, hash), ...options } })
  update(source, 'alt')
  await flushPromises()
  return { wrapper, api, update }
}

describe('Aufgaben in der Datei (dateien/56)', () => {
  it('trifft nur die verschachtelte Aufgabe mit gleichem Text und behält übrige Eingaben beim Rückgängigmachen', async () => {
    const { wrapper, api } = await open()
    await wrapper.get('[data-mode=split]').trigger('click')
    const editor = await sourceEditor(wrapper)
    editor.dispatch({ changes: { from: editor.state.doc.length, insert: '!' } })
    // Die geteilte Ansicht rendert die neue Fassung asynchron (renderMarkdownFile); bis dahin sind die Kästchen der
    // alten gesperrt. Unter Last war sie nach einem flushPromises noch nicht da (infrastructure/27): Der Test wartet auf die
    // vier Kästchen der neuen Fassung, frei zum Klicken.
    await vi.waitFor(() => expect(wrapper.findAll<HTMLInputElement>(boxes)[1]?.element.disabled).toBe(false))
    await flushPromises()
    const second = wrapper.findAll<HTMLInputElement>(boxes)[1]!
    expect(second.element.disabled).toBe(false)
    second.element.click()
    await flushPromises()
    expect(editor.state.doc.toString()).toBe(source.replace('  - [ ]', '  - [x]') + '!')
    expect(wrapper.findAll('.task-progress')).toHaveLength(3)
    expect(undo(editor)).toBe(true)
    expect(editor.state.doc.toString()).toBe(source + '!')
    expect(api.preview.save).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  it('macht im Lesemodus das große X rückgängig und sperrt bei einem neueren Stand auf der Platte', async () => {
    const { wrapper, update, api } = await open()
    const first = () => wrapper.findAll<HTMLInputElement>(boxes)[0]!
    expect(first().element.disabled).toBe(false)
    first().element.click()
    await flushPromises()
    expect(first().element.checked).toBe(false)
    await wrapper.get('.task-undo').trigger('click')
    await flushPromises()
    expect(first().element.checked).toBe(true)
    expect(wrapper.find('.dirty').exists()).toBe(false)
    first().element.click()
    await flushPromises()
    update('Neue Fassung', 'neu')
    await flushPromises()
    expect(first().element.disabled).toBe(true)
    expect(wrapper.find('.task-undo').exists()).toBe(false)
    expect(api.preview.save).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  it.each([{ readOnly: true }, { truncated: true }])('lässt die Kästchen bei %o passiv', async (flags) => {
    const { wrapper } = await open(flags)
    expect(wrapper.findAll<HTMLInputElement>(boxes).every((item) => item.element.disabled)).toBe(true)
    wrapper.unmount()
  })
})
