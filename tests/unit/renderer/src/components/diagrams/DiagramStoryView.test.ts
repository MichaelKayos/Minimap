import { readFileSync } from 'node:fs'
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import DiagramStoryView from '@src/renderer/src/components/diagrams/DiagramStoryView.vue'
import { DIAGRAM_TYPES } from '@src/shared/diagrams/types'
import type { FilePreview } from '@src/shared/explorer'
import type { PaneId } from '@src/shared/pane'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'

const opened = vi.hoisted(() => vi.fn(async () => undefined))
vi.mock('@src/renderer/src/composables/use-open-file', () => ({ useOpenFile: () => opened }))

const pane = 'p1' as PaneId
const path = 'docs/minimap.diagrams.json'
const minimap = readFileSync('docs/diagramme/minimap.diagrams.json', 'utf8')
const text = (content: string, truncated = false): FilePreview => ({
  kind: 'text',
  text: content,
  truncated,
  hash: 'h'
})

const urls = { create: vi.fn(() => 'blob:bild'), revoke: vi.fn() }
beforeEach(() => {
  vi.stubGlobal('URL', Object.assign(URL, { createObjectURL: urls.create, revokeObjectURL: urls.revoke }))
})
afterEach(() => vi.clearAllMocks())

async function open() {
  const api = createFakeApi()
  const { wrapper } = mountWithApp(DiagramStoryView, {
    api,
    props: { path, pane },
    attach: true
  })
  const tell = async (preview: FilePreview, at = path) => {
    api.emit('preview.update', { slot: pane, path: at as never, preview })
    await flushPromises()
    await vi.waitFor(() => expect(wrapper.find('.diagram-story').exists()).toBe(true))
  }
  return { api, wrapper, tell }
}

describe('DiagramStoryView', () => {
  it('bittet um den Stand der Datei, zeigt den ersten Schritt und blättert mit Knopf und Taste', async () => {
    const { api, wrapper, tell } = await open()
    expect(api.preview.show).toHaveBeenCalledWith({ slot: pane, path })
    expect(wrapper.text()).toContain('Diagramm wird gezeichnet')
    await tell(text(minimap))
    expect(wrapper.emitted('mode')?.at(-1)).toEqual(['readOnly'])
    expect(wrapper.get('h2').text()).toBe('Ein Fenster für alle Agenten')
    await vi.waitFor(() => expect(wrapper.get('img').attributes('src')).toBe('blob:bild'))
    expect(wrapper.text()).toContain('Schritt 1 von 6')

    await wrapper.get('.story-bar .primary').trigger('click')
    expect(wrapper.get('h2').text()).toBe('Minimap selbst schreibt keinen Code')
    expect(document.activeElement).toBe(wrapper.get('h2').element)
    await wrapper.get('h2').trigger('keydown', { key: 'End' })
    expect(wrapper.text()).toContain('Schritt 6 von 6')
    await wrapper.get('h2').trigger('keydown', { key: 'ArrowLeft', altKey: true })
    expect(wrapper.text()).toContain('Schritt 6 von 6')
    wrapper.unmount()
    expect(urls.revoke).toHaveBeenCalled()
  })

  it('bleibt beim Schritt, wenn die Datei sich ändert, und nimmt nur eigene Stände', async () => {
    const { wrapper, tell } = await open()
    await tell(text(minimap))
    await wrapper.findAll('.steps button')[2]!.trigger('click')
    await tell(text(minimap.replace('Innen getrennte Prozesse', 'Drei Prozesse')))
    expect(wrapper.get('h2').text()).toBe('Drei Prozesse')
    await tell(text('{}'), 'anderes.diagrams.json')
    expect(wrapper.emitted('mode')?.at(-1)).toEqual(['readOnly'])
    wrapper.unmount()
  })

  it('zeigt ohne Story jede Sicht als Schritt', async () => {
    const { wrapper, tell } = await open()
    const diagrams = { main: { type: 'c4', ...DIAGRAM_TYPES[0]!.example } }
    await tell(text(JSON.stringify({ format: 'minimap-diagrams/1', title: 'Shop', revision: 'a1', diagrams })))
    expect(wrapper.findAll('.steps li').map((li) => li.text())).toHaveLength(3)
    wrapper.unmount()
  })

  it.each([
    ['ungültigen Text', text('{'), 'invalidAtStart'],
    ['eine gekürzte Datei', text('{', true), 'tooLarge'],
    ['keinen Text', { kind: 'none' } as FilePreview, 'unavailable']
  ])('überlässt %s dem Quelltext', async (_name, preview, mode) => {
    const { wrapper, tell } = await open()
    await tell(preview)
    expect(wrapper.emitted('mode')?.at(-1)).toEqual([mode])
    wrapper.unmount()
  })

  it('öffnet einen Beleg an seiner Zeile und sagt, wenn es die Datei nicht gibt', async () => {
    const { api, wrapper, tell } = await open()
    await tell(text(minimap))
    const button = await vi.waitFor(() => wrapper.get('[data-test="diagram-sources"] button'))
    api.explorer.existingFiles.mockResolvedValueOnce([])
    await button.trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Datei nicht in der Umgebung')
    api.explorer.existingFiles.mockResolvedValueOnce(['PRODUCT.md' as never])
    await button.trigger('click')
    await flushPromises()
    expect(opened).toHaveBeenCalledExactlyOnceWith('PRODUCT.md', { line: expect.any(Number) })
    wrapper.unmount()
  })
})
