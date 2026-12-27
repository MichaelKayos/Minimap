import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import { describe, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { undo } from '@codemirror/commands'
import { mountWithApp } from '@tests/unit/mount'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import FilePreview from '@src/renderer/src/components/preview/FilePreview.vue'
import { sourceEditor, text } from './file-preview.testutil'

vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: (done: (job: unknown, result: unknown) => void) => ({
    render: async (job: { text: string }) => {
      done(job, await renderMarkdownFile(job.text, 'de'))
    },
    close: vi.fn()
  })
}))

const source = '---\ntitle: Test\n---\n# Titel\n\nErster Absatz\n\nZweiter Absatz [Link](a.md)'
async function openMode(mode: 'read' | 'split' | 'source' = 'read') {
  const pinia = createPinia()
  setActivePinia(pinia)
  const settings = useSettingsStore()
  settings.values.markdownMode = mode
  const path = 'Plan.md'
  const { wrapper, api } = mountWithApp(FilePreview, { props: { pane: 'p1', path }, pinia })
  api.emit('preview.update', { slot: 'p1', path, preview: text(source) })
  await flushPromises()
  return { wrapper, api, settings }
}

describe('Lesen und Bearbeiten von Markdown (dateien/66)', () => {
  it('zeigt im Split den lokalen Entwurf und erhält Rückgängig beim Wechsel', async () => {
    const { wrapper, api } = await openMode('split')
    const editor = await sourceEditor(wrapper)
    await vi.waitFor(() => expect(wrapper.get('article').text()).toContain('Erster Absatz'))
    editor.dispatch({ changes: { from: editor.state.doc.length, insert: ' Neu' } })
    await vi.waitFor(() => expect(wrapper.get('article').text()).toContain('Neu'))
    expect(api.preview.save).not.toHaveBeenCalled()
    await wrapper.get('[data-mode=read]').trigger('click')
    await wrapper.get('[data-mode=split]').trigger('click')
    expect(undo(await sourceEditor(wrapper))).toBe(true)
    expect(editor.state.doc.toString()).toBe(source)
    wrapper.unmount()
  })
  it('trifft nach YAML den Absatz und stellt bei der Rückkehr den gewählten Absatz wieder her', async () => {
    const { wrapper } = await openMode()
    await vi.waitFor(() => expect(wrapper.find('article [data-source-block="2"]').exists()).toBe(true))
    const scroll = vi.spyOn(HTMLElement.prototype, 'scrollIntoView')
    await wrapper.get('article [data-source-block="2"]').trigger('dblclick')
    const editor = await sourceEditor(wrapper)
    expect(editor.state.selection.main.head).toBe(source.indexOf('Zweiter Absatz'))
    editor.dispatch({ selection: { anchor: source.indexOf('Erster Absatz') } })
    await wrapper.get('[data-mode=read]').trigger('click')
    await vi.waitFor(() => expect(scroll).toHaveBeenCalled())
    expect(scroll.mock.instances.at(-1)).toBe(wrapper.get('article [data-source-block="1"]').element)
    scroll.mockRestore()
    wrapper.unmount()
  })

  it('lässt interaktive Elemente in Ruhe und merkt sich die Teilung für Tastatur und Kontextmenü', async () => {
    const { wrapper, settings } = await openMode('split')
    await sourceEditor(wrapper)
    await wrapper.get('[data-mode=read]').trigger('click')
    await vi.waitFor(() => expect(wrapper.find('article a').exists()).toBe(true))
    await wrapper.get('article a').trigger('dblclick')
    const paragraph = wrapper.get('article [data-source-block="1"]')
    for (const tag of ['button', 'input']) {
      const child = document.createElement(tag)
      paragraph.element.append(child)
      child.dispatchEvent(new MouseEvent('dblclick', { bubbles: true }))
    }
    expect(wrapper.find('.markdown-split').exists()).toBe(false)
    settings.values.markdownDoubleClick = false
    await paragraph.trigger('dblclick')
    expect(wrapper.find('.markdown-split').exists()).toBe(false)
    await paragraph.trigger('contextmenu')
    await wrapper.get('[data-command="document-edit"]').trigger('click')
    await flushPromises()
    expect(wrapper.find('.markdown-split').exists()).toBe(true)
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 'P', ctrlKey: true, shiftKey: true, cancelable: true }))
    await flushPromises()
    expect(wrapper.find('.markdown-split').exists()).toBe(false)
    wrapper.unmount()
  })
})
