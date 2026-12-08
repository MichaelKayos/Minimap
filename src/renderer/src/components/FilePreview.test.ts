import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../../tests/unit/mount'
import FilePreview from './FilePreview.vue'

// Der Arbeits-Thread färbt nur ein; ohne ihn zeigt der Editor den Text ungefärbt.
vi.mock('../preview/renderer', () => ({
  createRenderer: () => ({ render: vi.fn(), close: vi.fn() })
}))

async function openText(text: string) {
  const mounted = mountWithApp(FilePreview, {
    props: { path: 'docs/notiz.txt' },
    stubs: { CanvasView: true, MarkdownView: true }
  })
  mounted.api.emit('preview.update', {
    slot: 'primary',
    path: 'docs/notiz.txt',
    preview: { kind: 'text', text, truncated: false, hash: 'h1' }
  })
  await flushPromises()
  return mounted
}

describe('FilePreview', () => {
  it('meldet sich beim Öffnen für seine Hälfte an und zeigt den Text im Editor', async () => {
    const { wrapper, api } = await openText('eins\nzwei')
    expect(api.preview.show).toHaveBeenCalledWith({ slot: 'primary', path: 'docs/notiz.txt' })
    const area = wrapper.get('textarea').element as HTMLTextAreaElement
    expect(area.value).toBe('eins\nzwei')
    expect(wrapper.find('.dirty').exists()).toBe(false)
  })

  it('markiert Änderungen mit * und speichert auf Cmd+S mit dem gelesenen Hash', async () => {
    const { wrapper, api } = await openText('eins')
    api.preview.save.mockResolvedValue({ ok: true, hash: 'h2' })
    await wrapper.get('textarea').setValue('eins und mehr')
    expect(wrapper.find('.dirty').exists()).toBe(true)

    api.emit('preview.saveRequested', undefined)
    await flushPromises()
    expect(api.preview.save).toHaveBeenCalledWith({
      path: 'docs/notiz.txt',
      text: 'eins und mehr',
      expectedHash: 'h1',
      overwrite: false
    })
    expect(wrapper.find('.dirty').exists()).toBe(false)
  })

  it('beachtet Vorschauen der anderen Hälfte nicht', async () => {
    const { wrapper, api } = await openText('eins')
    api.emit('preview.update', {
      slot: 'secondary',
      path: 'docs/notiz.txt',
      preview: { kind: 'text', text: 'fremd', truncated: false, hash: 'h9' }
    })
    await flushPromises()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('eins')
  })

  it('meldet sich beim Schließen ab', async () => {
    const { wrapper, api } = await openText('eins')
    expect(api.listeners('preview.update')).toBe(1)
    wrapper.unmount()
    expect(api.listeners('preview.update')).toBe(0)
    expect(api.preview.show).toHaveBeenLastCalledWith({ slot: 'primary' })
  })
})
