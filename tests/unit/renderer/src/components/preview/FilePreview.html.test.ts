/** HTML-Dateien in der Vorschau: der abgeschottete Rahmen, der Umschalter und die Leiste für Links (html-vorschau). */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import type { FilePreview as Preview } from '@src/shared/explorer'
import { open, text } from './file-preview.testutil'

vi.mock('@src/renderer/src/preview/renderer', async () => (await import('./file-preview-worker.testutil')).rendererMock)

describe('FilePreview: HTML', () => {
  const page = (fields: Partial<Extract<Preview, { kind: 'text' }>> = {}): Preview => ({
    ...(text('<p>Hallo</p>') as Extract<Preview, { kind: 'text' }>),
    frameUrl: 'minimap-preview://t/?v=1',
    ...fields
  })
  const tooLarge: Preview = {
    kind: 'text',
    text: '<p>Hallo</p>',
    truncated: true,
    hash: 'h1',
    tooLargeToRender: true
  }
  // Den Rahmen lädt die Vorschau erst bei Bedarf nach.
  const loaded = async () => {
    await vi.dynamicImportSettled()
    await flushPromises()
  }
  const frame = (wrapper: { find(selector: string): { exists(): boolean } }) => wrapper.find('iframe')
  const openPage = async (preview: Preview = page(), props: Record<string, unknown> = {}) => {
    const opened = await open(preview, { path: 'docs/seite.html', props })
    await loaded()
    return opened
  }
  const request = (address: string, slot = 'p1', path = 'docs/seite.html') => ({ slot, path, address })

  it('zeigt die Datei gerendert in einem abgeschotteten Rahmen', async () => {
    const { wrapper } = await openPage()
    const iframe = wrapper.get('iframe')
    expect(iframe.attributes('src')).toBe('minimap-preview://t/?v=1')
    expect(iframe.attributes('sandbox')).toBe('allow-scripts allow-forms')
    expect(iframe.attributes('referrerpolicy')).toBe('no-referrer')
    expect(iframe.attributes('allow')).toBeUndefined()
    expect(iframe.attributes('title')).toBe('Gerenderte Seite seite.html')
    expect(wrapper.find('textarea').exists()).toBe(false)
  })

  it('wechselt zum Quelltext und zurück, auch bei .htm', async () => {
    const { wrapper } = await open(page(), { path: 'docs/seite.HTM' })
    await loaded()
    const [rendered, source] = wrapper.findAll('.modes button')
    await source!.trigger('click')
    expect(frame(wrapper).exists()).toBe(false)
    expect(wrapper.get('textarea').element.value).toBe('<p>Hallo</p>')
    await rendered!.trigger('click')
    await loaded()
    expect(frame(wrapper).exists()).toBe(true)
  })

  it('lädt mit jeder neuen Adresse neu', async () => {
    const { wrapper, send } = await openPage()
    await send(page({ text: '<p>Neu</p>', hash: 'h2', frameUrl: 'minimap-preview://t/?v=2' }))
    expect(wrapper.get('iframe').attributes('src')).toBe('minimap-preview://t/?v=2')
  })

  it('sagt im Rahmen nicht, dass nur der Anfang da ist', async () => {
    const { wrapper } = await openPage(page({ truncated: true }))
    expect(frame(wrapper).exists()).toBe(true)
    expect(wrapper.text()).not.toContain('nur der Anfang')
  })

  it('zeigt bei einer zu großen Datei „Keine Vorschau“ mit Grund; der Quelltext bleibt lesbar', async () => {
    const { wrapper, api } = await openPage(tooLarge)
    expect(frame(wrapper).exists()).toBe(false)
    expect(wrapper.get('.nothing h2').text()).toBe('Keine Vorschau')
    expect(wrapper.get('.nothing .notice').text()).toBe('Die Datei ist größer als 20 MB.')
    await wrapper.get('.nothing button').trigger('click')
    expect(api.preview.openFile).toHaveBeenCalledWith('docs/seite.html')

    await wrapper.findAll('.modes button')[1]!.trigger('click')
    expect(wrapper.find('.nothing').exists()).toBe(false)
    expect(wrapper.text()).toContain('nur der Anfang')
    expect(wrapper.get('pre.code').text()).toBe('<p>Hallo</p>')
  })

  it('zeigt einen Link nach außen erst als Leiste und öffnet ihn auf Knopfdruck', async () => {
    const { wrapper, api } = await openPage()
    api.emit('preview.linkRequested', request('https://example.org/a'))
    await flushPromises()
    const bar = wrapper.get('.link-request')
    expect(bar.text()).toContain('Die Seite möchte https://example.org/a öffnen.')
    expect(api.app.openExternal).not.toHaveBeenCalled()

    api.emit('preview.linkRequested', request('https://example.org/b'))
    await flushPromises()
    expect(wrapper.get('.link-request').text()).toContain('https://example.org/b')

    await wrapper.get('.link-request button.open').trigger('click')
    expect(api.app.openExternal).toHaveBeenCalledExactlyOnceWith({ url: 'https://example.org/b' })
    expect(wrapper.find('.link-request').exists()).toBe(false)
  })

  it('schließt die Leiste, ohne etwas zu öffnen', async () => {
    const { wrapper, api } = await openPage()
    api.emit('preview.linkRequested', request('https://example.org/a'))
    await flushPromises()
    await wrapper.get('.link-request button.dismiss').trigger('click')
    expect(wrapper.find('.link-request').exists()).toBe(false)
    expect(api.app.openExternal).not.toHaveBeenCalled()
  })

  it('beachtet Anfragen der anderen Hälfte und anderer Dateien nicht', async () => {
    const { wrapper, api } = await openPage(page(), { pane: 'p2' })
    api.emit('preview.linkRequested', request('https://example.org/a', 'p1'))
    api.emit('preview.linkRequested', request('https://example.org/a', 'p2', 'docs/andere.html'))
    await flushPromises()
    expect(wrapper.find('.link-request').exists()).toBe(false)
    api.emit('preview.linkRequested', request('https://example.org/a', 'p2'))
    await flushPromises()
    expect(wrapper.find('.link-request').exists()).toBe(true)
  })

  it('räumt die Leiste beim Wechsel zum Quelltext und meldet sich beim Schließen ab', async () => {
    const { wrapper, api } = await openPage()
    api.emit('preview.linkRequested', request('https://example.org/a'))
    await flushPromises()
    await wrapper.findAll('.modes button')[1]!.trigger('click')
    expect(wrapper.find('.link-request').exists()).toBe(false)
    await wrapper.findAll('.modes button')[0]!.trigger('click')
    await loaded()
    expect(frame(wrapper).exists()).toBe(true)
    expect(wrapper.find('.link-request').exists()).toBe(false)
    expect(api.listeners('preview.linkRequested')).toBe(1)
    wrapper.unmount()
    expect(api.listeners('preview.linkRequested')).toBe(0)
  })
})
