import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import { useExplorerStore } from '@src/renderer/src/stores/explorer'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import MarkdownView from '@src/renderer/src/components/preview/MarkdownView.vue'

async function open() {
  const api = createFakeApi()
  api.preview.documentImage.mockResolvedValue({
    data: new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]),
    mimeType: 'image/png'
  })
  const { html } = await renderMarkdownFile(
    '![Alt](a.png "Am Steg")\n\n![Netz](https://img.example.org/test.png)\n\n![Zwei](b.png "Am Ufer")',
    'de'
  )
  const { wrapper } = mountWithApp(MarkdownView, {
    api,
    attach: true,
    props: { context: { profile: 'file', path: 'docs/a.md' }, html }
  })
  useEnvironmentStore().environment = { path: '/test', name: 'Test' }
  await flushPromises()
  const images = wrapper.findAll('article img')
  for (const image of images) {
    Object.defineProperties(image.element, { naturalWidth: { value: 1024 }, naturalHeight: { value: 512 } })
    await image.trigger('load')
  }
  const first = wrapper.get<HTMLElement>('.document-image')
  first.element.focus()
  await first.trigger('keydown', { key: 'Enter' })
  await vi.waitFor(() => expect(wrapper.find('dialog').exists()).toBe(true), { timeout: 3000 })
  return { api, wrapper, first }
}

describe('Bildbetrachter im Markdown', () => {
  it('überspringt gesperrte Quellen, zeigt den Titel und gibt beim Schließen den Fokus zurück', async () => {
    const { api, wrapper, first } = await open()
    try {
      const dialog = wrapper.get('dialog')
      expect(dialog.get('figcaption').text()).toBe('Am Steg')
      await dialog.trigger('keydown', { key: 'ArrowRight' })
      expect(dialog.get('figcaption').text()).toBe('Am Ufer')
      await dialog.trigger('keydown', { key: 'ArrowRight' })
      expect(dialog.get('figcaption').text()).toBe('Am Steg')
      await dialog.trigger('keydown', { key: 'ArrowLeft' })
      expect(dialog.get('figcaption').text()).toBe('Am Ufer')
      expect(api.preview.externalImage).not.toHaveBeenCalled()
      await dialog.trigger('cancel')
      await flushPromises()
      expect(wrapper.find('dialog').exists()).toBe(false)
      expect(document.activeElement).toBe(first.element)
    } finally {
      wrapper.unmount()
    }
  })

  it('wechselt zwischen Originalgröße, Zoom und Einpassen und kopiert als PNG', async () => {
    const { api, wrapper } = await open()
    try {
      api.clipboard.writeImage.mockResolvedValue({ ok: true })
      const dialog = wrapper.get('dialog')
      await dialog.get('.original').trigger('click')
      expect(dialog.get('img').attributes('style')).toContain('1024px')
      await dialog.get('.zoom-in').trigger('click')
      expect(dialog.get('img').attributes('style')).toContain('1280px')
      await dialog.get('.fit').trigger('click')
      expect(dialog.get('.fit').attributes('aria-pressed')).toBe('true')
      await dialog.get('.copy-image').trigger('click')
      await vi.waitFor(() => expect(api.clipboard.writeImage).toHaveBeenCalledOnce())
      expect(api.clipboard.writeImage).toHaveBeenCalledWith(expect.any(Uint8Array))
      await dialog.get('.show-file').trigger('click')
      expect(useExplorerStore().revealPath).toBe('docs/a.png')
      expect(wrapper.find('dialog').exists()).toBe(false)
    } finally {
      wrapper.unmount()
    }
  })
})
