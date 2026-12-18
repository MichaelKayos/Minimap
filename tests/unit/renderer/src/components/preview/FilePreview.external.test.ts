import { nextTick } from 'vue'
import { flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import FilePreview from '@src/renderer/src/components/preview/FilePreview.vue'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import { sourceEditor, text } from './file-preview.testutil'
// Die erste Modultransformation gehört zur Testeinrichtung. Die Ansicht lädt weiterhin asynchron.
import '@src/renderer/src/components/preview/MarkdownEditor.vue'

// Schon die erste Darstellung lädt Erweiterungen asynchron. Ein einzelnes
// flushPromises wartet nicht auf diese Importe.
const rendering = vi.hoisted(() => ({ done: Promise.resolve() }))

vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: (done: (job: unknown, result: unknown) => void) => ({
    render(job: { text: string }) {
      rendering.done = renderMarkdownFile(job.text, 'de').then((result) => done(job, result))
    },
    close: vi.fn()
  })
}))

const source = '# Bericht\n\n## A\n\nEins\n\n## B\n\nZwei'
async function openFile() {
  const path = 'Bericht.md'
  const { wrapper, api } = mountWithApp(FilePreview, {
    props: { pane: 'p1', path },
    stubs: { teleport: false },
    attach: true
  })
  const send = async (value: string, hash: string) => {
    api.emit('preview.update', { path, slot: 'p1', preview: text(value, hash) })
    await nextTick()
    await rendering.done
    await flushPromises()
  }
  await send(source, 'a')
  return { wrapper, api, send, path }
}
describe('Von außen geändertes Markdown', () => {
  it('bündelt eine Schreibserie, wahrt die Lesestelle und öffnet beim Sprung einen verdeckten Abschnitt', async () => {
    const { wrapper, send } = await openFile()
    const body = wrapper.get<HTMLElement>('.body').element
    const headings = wrapper.findAll('article h2')
    expect(headings).toHaveLength(2)
    const anchor = headings[1]!.element
    const rect = vi.spyOn(anchor, 'getBoundingClientRect')
    rect.mockImplementation(
      () => new DOMRect(0, body.querySelectorAll('p[data-source-block]').length > 2 ? 140 : 40, 150, 22)
    )
    body.scrollTop = 100
    await send(source.replace('Eins', 'Neu\n\nZusatz'), 'b')
    expect(body.scrollTop).toBe(200)
    expect(wrapper.findAll('[data-external-change]')).toHaveLength(1)
    await send(source.replace('Eins', 'Neu\n\nZusatz').replace('Zwei', 'Aktuell'), 'c')
    expect(wrapper.findAll('[data-external-change]')).toHaveLength(2)
    expect(wrapper.get('.next-change').text()).toContain('2')
    await wrapper.get('article h1 .section-fold').trigger('click')
    expect(wrapper.get('article h2').isVisible()).toBe(false)
    await wrapper.get('.next-change').trigger('click')
    expect(wrapper.get('article h2').isVisible()).toBe(true)
    await wrapper.get('.dismiss-changes').trigger('click')
    expect(wrapper.findAll('[data-external-change]')).toHaveLength(0)
    wrapper.unmount()
  })

  it('markiert keine eigenen Eingaben und pausiert beim Löschen oder Umbenennen die Automatik', async () => {
    const { wrapper, api, path } = await openFile()
    await wrapper.get('[data-mode=split]').trigger('click')
    await vi.dynamicImportSettled()
    const editor = await sourceEditor(wrapper)
    vi.useFakeTimers()
    try {
      useSettingsStore().set('autoSave', true)
      editor.dispatch({ changes: { from: source.length, insert: ' lokal' } })
      await flushPromises()
      expect(wrapper.find('.next-change').exists()).toBe(false)
      api.emit('preview.update', { slot: 'p1', path, preview: { kind: 'unavailable', reason: 'missing' } })
      await vi.advanceTimersByTimeAsync(2000)
      expect(editor.state.doc.toString()).toBe(source + ' lokal')
      expect(wrapper.get('[role=alert]').text()).toContain('umbenannt')
      expect(api.preview.save).not.toHaveBeenCalled()
    } finally {
      vi.useRealTimers()
      wrapper.unmount()
    }
  })
})
