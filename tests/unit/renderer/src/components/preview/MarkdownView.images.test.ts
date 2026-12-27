import { defineComponent, h, shallowRef } from 'vue'
import { useDocumentImages } from '@src/renderer/src/composables/use-document-images'
import { useWikiLinks } from '@src/renderer/src/composables/use-wiki-links'
import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import MarkdownView from '@src/renderer/src/components/preview/MarkdownView.vue'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'

const png = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M/wHwAF/gL+X2NDWQAAAABJRU5ErkJggg=='
const html = async (source: string) => (await renderMarkdownFile(source, 'de')).html

describe('Bilder der Markdown-Datei', () => {
  it('behält Bildfreigabe und Linkprüfung beim erneuten Rendern desselben Dateikontexts', async () => {
    const api = createFakeApi()
    api.search.markdownSuggestions.mockResolvedValue({ documents: [], files: [], truncated: false })
    api.explorer.linkTarget.mockResolvedValue(null)
    // Vue liefert useTemplateRef im Produktionsbuild direkt als shallowRef.
    // Der zusätzliche readonly-Wrapper im Entwicklungsbuild verdeckt das Problem.
    const context = shallowRef({ profile: 'file' as const, path: 'docs/Index.md' })
    const article = shallowRef<HTMLElement | null>(null)
    const generation = shallowRef(0)
    const markup = await html('![Bild](https://example.invalid/bild.png)\n\n[Fehlt](fehlt.md)')
    const { wrapper } = mountWithApp(
      defineComponent({
        setup() {
          const props = {
            get context() {
              return context.value
            },
            html: markup
          }
          useWikiLinks(article, props, async () => undefined)
          useDocumentImages(article, props)
          return () => h('article', { key: generation.value, ref: article, innerHTML: markup })
        }
      }),
      { api }
    )
    await flushPromises()
    expect(wrapper.get('a').attributes('data-state')).toBe('unresolved')
    const host = () => wrapper.get('[data-image-source]').element.nextElementSibling
    const controls = host()
    expect(controls).not.toBeNull()
    context.value = { ...context.value }
    await flushPromises()
    expect(api.explorer.linkTarget).toHaveBeenCalledExactlyOnceWith('docs/fehlt.md')
    expect(host()).toBe(controls)
    context.value = { ...context.value, path: 'neu/Index.md' }
    await flushPromises()
    expect(api.explorer.linkTarget).toHaveBeenLastCalledWith('neu/fehlt.md')
    const previous = host()
    expect(previous).not.toBeNull()
    expect(previous).not.toBe(controls)
    generation.value++
    await flushPromises()
    expect(previous?.parentNode).toBeNull()
    expect(host()).not.toBeNull()
    expect(wrapper.get('a').attributes('data-state')).toBe('unresolved')
    expect(api.preview.externalImage).not.toHaveBeenCalled()
    wrapper.unmount()
  })

  it('löst Pfad, Titel und Alternativtext auf und gibt die Adresse beim Wechsel wieder frei', async () => {
    const api = createFakeApi()
    api.preview.documentImage.mockResolvedValue({
      data: new Uint8Array([0x89, 0x50, 0x4e, 0x47, 13, 10, 26, 10]),
      mimeType: 'image/png'
    })
    const revoke = vi.spyOn(URL, 'revokeObjectURL')
    const { wrapper } = mountWithApp(MarkdownView, {
      api,
      props: {
        context: { profile: 'file', path: 'docs/Index.md' },
        html: await html('![Foto](../img/Ein%20Bild.png "Der Titel")')
      }
    })
    await flushPromises()
    expect(api.preview.documentImage).toHaveBeenCalledExactlyOnceWith('img/Ein Bild.png')
    const image = wrapper.get('img')
    expect(image.attributes('alt')).toBe('Foto')
    expect(image.attributes('title')).toBe('Der Titel')
    const url = image.attributes('src')
    expect(url).toMatch(/^blob:/)
    await wrapper.setProps({ html: await html('![Foto](../img/Ein%20Bild.png "Der Titel")\n\nNeuer Absatz') })
    await flushPromises()
    expect(wrapper.get('img').element).toBe(image.element)
    expect(api.preview.documentImage).toHaveBeenCalledOnce()
    expect(revoke).not.toHaveBeenCalledWith(url)
    await wrapper.setProps({ html: '<p>Text</p>' })
    expect(revoke).toHaveBeenCalledWith(url)
    wrapper.unmount()
    revoke.mockRestore()
  })
  it('wechselt die Pfadbasis auch bei identischem Markdown und verwirft die frühere Antwort', async () => {
    const api = createFakeApi()
    let complete!: (result: { mimeType: string; data: Uint8Array }) => void
    api.preview.documentImage
      .mockReturnValueOnce(
        new Promise((resolve) => {
          complete = resolve
        })
      )
      .mockResolvedValue({ reason: 'missing' })
    const { wrapper } = mountWithApp(MarkdownView, {
      api,
      props: { context: { profile: 'file', path: 'docs/a.md' }, html: await html('![Foto](bild.png)') }
    })
    await flushPromises()
    await wrapper.setProps({ context: { profile: 'file', path: 'andere/b.md' } })
    await flushPromises()
    expect(api.preview.documentImage).toHaveBeenLastCalledWith('andere/bild.png')
    complete({ data: new Uint8Array([0x89]), mimeType: 'image/png' })
    await flushPromises()
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('nicht gefunden')
    wrapper.unmount()
  })

  it('zeigt bei defekten und nicht gefundenen Bildern die Ursache und den Alternativtext', async () => {
    const api = createFakeApi()
    api.preview.documentImage.mockResolvedValue({ reason: 'missing' })
    const { wrapper } = mountWithApp(MarkdownView, {
      api,
      props: {
        context: { profile: 'file', path: 'docs/a.md' },
        html: await html('![Pegel](fehlt.png)\n\n![Defekt](data:image/png;base64,' + png + ')')
      }
    })
    await flushPromises()
    expect(wrapper.text()).toContain('Pegel')
    expect(wrapper.text()).toContain('nicht gefunden')
    await wrapper.get('img').trigger('error')
    expect(wrapper.text()).toContain('Defekt')
    expect(wrapper.text()).toContain('nicht lesbar')
    wrapper.unmount()
  })
  it('lädt weder fremde Adressen noch Pfade nach außen und begrenzt die eingebetteten Daten', async () => {
    const source =
      '![Netz](https://example.invalid/x.png)\n\n![außen](../../bild.png)\n\n![riesig](data:image/png;base64,' +
      'A'.repeat(360000) +
      ')\n\n![falsch](data:image/gif;base64,' +
      png +
      ')'
    const { wrapper, api } = mountWithApp(MarkdownView, {
      props: { context: { profile: 'file', path: 'docs/a.md' }, html: await html(source) }
    })
    await flushPromises()
    expect(api.preview.documentImage).not.toHaveBeenCalled()
    expect(wrapper.find('img').exists()).toBe(false)
    expect(wrapper.text()).toContain('Freigabe')
    expect(wrapper.text()).toContain('außerhalb')
    expect(wrapper.text()).toContain('zu groß')
    expect(wrapper.text()).toContain('Bildtyp')
    expect(wrapper.html().length).toBeLessThan(4000)
    wrapper.unmount()
  })
  it('liest ohne Pfad und in der Inbox keine Projektdateien', async () => {
    for (const context of [{ profile: 'ticket' }, { profile: 'inbox', path: 'a.md' }] as const) {
      const { wrapper, api } = mountWithApp(MarkdownView, { props: { context, html: await html('![Foto](bild.png)') } })
      await flushPromises()
      expect(api.preview.documentImage).not.toHaveBeenCalled()
      expect(wrapper.text()).toContain('Foto')
      wrapper.unmount()
    }
  })
})
