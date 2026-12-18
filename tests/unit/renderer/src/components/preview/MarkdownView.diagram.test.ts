import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import * as picture from '@src/renderer/src/preview/diagram-picture'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import MarkdownView from '@src/renderer/src/components/preview/MarkdownView.vue'

async function open(code: string) {
  const { html } = await renderMarkdownFile('~~~mermaid\n' + code + '\n~~~', 'de')
  const mounted = mountWithApp(MarkdownView, {
    props: { html, context: { profile: 'file', path: 'docs/Plan.md' } },
    stubs: { teleport: false },
    attach: true
  })
  await flushPromises()
  if (html.includes('diagram-tools'))
    await vi.waitFor(() => expect(mounted.wrapper.find('figure select').exists()).toBe(true), { timeout: 3000 })
  return mounted
}

describe('Mermaid in der Dokumentansicht', () => {
  beforeEach(() => vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('Offline'))))
  afterEach(() => {
    expect(fetch).not.toHaveBeenCalled()
    vi.unstubAllGlobals()
  })

  it('wechselt Theme und Quelle und kopiert den unveränderten Diagrammtext', async () => {
    const code = 'flowchart LR\n  A --> B'
    const { wrapper, api } = await open(code)
    try {
      const diagram = wrapper.get('figure.diagram')
      await diagram.get('select').setValue('paper')
      expect(diagram.attributes('data-tone')).toBe('paper')
      await diagram.get('.diagram-source').trigger('click')
      expect(diagram.get('pre').text()).toBe(code)
      expect(diagram.get('svg').isVisible()).toBe(false)
      api.clipboard.writeText.mockResolvedValue({ ok: true })
      await diagram.get('.diagram-copy').trigger('click')
      expect(api.clipboard.writeText).toHaveBeenCalledExactlyOnceWith(code + '\n')
    } finally {
      wrapper.unmount()
    }
  })

  it('kehrt nach dem Schließen des Vollbilds ohne Klickfokus zum Diagrammschalter zurück', async () => {
    const { wrapper } = await open('flowchart LR\n  A --> B')
    const blob = new Blob(['Diagramm'], { type: 'image/svg+xml' })
    const image = vi
      .spyOn(picture, 'diagramPicture')
      .mockResolvedValue({ element: new Image(), url: URL.createObjectURL(blob), blob, alt: 'Bild', title: '' })
    try {
      const trigger = wrapper.get('.diagram-full')
      await trigger.trigger('click')
      await vi.dynamicImportSettled()
      await flushPromises()
      wrapper.get<HTMLButtonElement>('dialog .fit').element.focus()
      await wrapper.get('dialog').trigger('cancel')
      expect(document.activeElement).toBe(trigger.element)
    } finally {
      image.mockRestore()
      wrapper.unmount()
    }
  })

  it('zeigt bei fehlerhafter Quelle Position, Fehlergrund und Quelltext', async () => {
    const { wrapper } = await open('flowchart LR\n A -->')
    try {
      expect(wrapper.get('.diagram-error').text()).toMatch(/Zeile 2.*Spalte/)
      expect(wrapper.get('pre').text()).toContain('flowchart LR')
    } finally {
      wrapper.unmount()
    }
  })

  it('hält sehr breite Diagramme passiv und bietet den Export im Dokumentordner an', async () => {
    const code =
      'flowchart LR\n' +
      Array.from({ length: 25 }, (_, index) => 'A' + index).join(' --> ') +
      '\nclick A1 "https://example.org"'
    const { wrapper, api } = await open(code)
    try {
      const svg = wrapper.get('figure svg')
      expect(Number(svg.attributes('width'))).toBeGreaterThan(1000)
      expect(wrapper.find('figure svg a, figure svg image, figure svg script, figure svg foreignObject').exists()).toBe(
        false
      )
      await wrapper.get('.diagram-svg').trigger('click')
      expect(api.preview.exportDiagram).not.toHaveBeenCalled()
      api.preview.exportDiagram.mockResolvedValue({ path: 'docs/Ablauf.svg' })
      await wrapper.get('dialog input').setValue('Ablauf')
      await wrapper.get('dialog form').trigger('submit')
      await vi.waitFor(() =>
        expect(api.preview.exportDiagram).toHaveBeenCalledWith(
          expect.objectContaining({ path: 'docs/Plan.md', name: 'Ablauf', format: 'svg', parts: expect.any(Array) })
        )
      )
    } finally {
      wrapper.unmount()
    }
  })
})
