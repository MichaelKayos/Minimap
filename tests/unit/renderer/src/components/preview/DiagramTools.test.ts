// Verdrahtung der Diagramm-Werkzeuge in der Vorschau (infrastructure/24): Knöpfe lösen die Abläufe
// aus `use-diagram-export.ts` mit den richtigen Argumenten aus; die Abläufe selbst prüft
// `use-diagram-export.node.test.ts`.
import { afterEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { m } from '@src/renderer/src/composables/use-i18n'
import DiagramTools from '@src/renderer/src/components/preview/DiagramTools.vue'

function deferred<T>() {
  let resolve!: (value: T) => void
  const promise = new Promise<T>((yes) => (resolve = yes))
  return { promise, resolve }
}

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
  vi.restoreAllMocks()
})

function diagram(): HTMLElement {
  const block = document.createElement('div')
  block.innerHTML =
    '<div class="diagram-tools"></div><pre>graph TD; A--&gt;B</pre>' +
    '<svg xmlns="http://www.w3.org/2000/svg"><rect width="4" height="4"></rect></svg>'
  return block
}

function show({ path }: { path?: string } = { path: 'docs/plan.md' }) {
  const block = diagram()
  const { wrapper, api } = mountWithApp(DiagramTools, { props: { block, path }, stubs: { ImageViewer: true } })
  mounted = wrapper
  const button = (selector: string) => wrapper.get<HTMLButtonElement>(selector)
  return { wrapper, api, block, button }
}

const labels = () => m().diagrams

describe('DiagramTools: Darstellung (infrastructure/24)', () => {
  it('setzt Farbschema und Quelltext am Block und beschriftet den Knopf danach', async () => {
    const { wrapper, block, button } = show()
    expect(block.getAttribute('data-tone')).toBe('document')
    const other = Object.keys(labels().themes).find((key) => key !== 'document')!
    await wrapper.get('select').setValue(other)
    expect(block.getAttribute('data-tone')).toBe(other)
    expect(block.querySelector('pre')!.hidden).toBe(true)
    await button('.diagram-source').trigger('click')
    expect(block.hasAttribute('data-source')).toBe(true)
    expect(block.querySelector('pre')!.hidden).toBe(false)
    expect(block.querySelector('svg')!.style.display).toBe('none')
    expect(button('.diagram-source').attributes('aria-pressed')).toBe('true')
    expect(button('.diagram-source').text()).toBe(labels().show)
  })

  it('zeigt SVG und PNG nur mit einer Datei, neben der gespeichert werden kann', () => {
    const { wrapper } = show({})
    expect(wrapper.find('.diagram-svg').exists()).toBe(false)
    expect(wrapper.find('.diagram-png').exists()).toBe(false)
  })
})

describe('DiagramTools: Kopieren (infrastructure/24)', () => {
  it('kopiert den Quelltext und meldet das Ergebnis im Statusbereich', async () => {
    const { wrapper, api, button } = show()
    api.clipboard.writeText.mockResolvedValue({ ok: true } as never)
    await button('.diagram-copy').trigger('click')
    await flushPromises()
    expect(api.clipboard.writeText).toHaveBeenCalledWith('graph TD; A-->B')
    expect(wrapper.get('[role="status"]').text()).toBe(labels().copied)
    api.clipboard.writeText.mockRejectedValue(new Error('weg'))
    await button('.diagram-copy').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toBe(labels().failed)
  })
})

describe('DiagramTools: Speichern als SVG (infrastructure/24)', () => {
  it('fragt den Namen, speichert neben der Datei und meldet den Pfad', async () => {
    const { wrapper, api, button } = show()
    api.preview.exportDiagram.mockResolvedValue({ path: 'docs/Ablauf.svg' } as never)
    await button('.diagram-svg').trigger('click')
    expect(wrapper.get('.diagram-export h1').text()).toBe(labels().title(labels().svg))
    await wrapper.get('.diagram-export input').setValue('  Ablauf ')
    await wrapper.get('.diagram-export form').trigger('submit')
    await flushPromises()
    expect(api.preview.exportDiagram).toHaveBeenCalledWith(
      expect.objectContaining({ path: 'docs/plan.md', name: 'Ablauf', format: 'svg', parts: expect.any(Array) })
    )
    expect(wrapper.find('.diagram-export').exists()).toBe(false)
    expect(wrapper.get('[role="status"]').text()).toBe(labels().saved('docs/Ablauf.svg'))
  })

  it('sperrt den Dialog, solange gespeichert wird, und zeigt eine Ablehnung', async () => {
    const { wrapper, api, button } = show()
    const answer = deferred<unknown>()
    api.preview.exportDiagram.mockReturnValue(answer.promise as never)
    await button('.diagram-svg').trigger('click')
    await wrapper.get('.diagram-export form').trigger('submit')
    await flushPromises()
    const field = () => wrapper.get<HTMLInputElement>('.diagram-export input')
    const actions = () => wrapper.findAll<HTMLButtonElement>('.diagram-export footer button')
    expect(field().element.disabled).toBe(true)
    expect(actions().every((action) => action.element.disabled)).toBe(true)
    expect(button('.diagram-full').element.disabled).toBe(true)
    answer.resolve({ reason: 'invalid' })
    await flushPromises()
    expect(field().element.disabled).toBe(false)
    expect(wrapper.get('.diagram-export [role="alert"]').text()).toBe(labels().failed)
  })

  it('sperrt „Speichern“ ohne Namen und schließt mit Abbrechen', async () => {
    const { wrapper, button } = show()
    await button('.diagram-png').trigger('click')
    expect(wrapper.get('.diagram-export h1').text()).toBe(labels().title(labels().png))
    await wrapper.get('.diagram-export input').setValue('   ')
    const [cancel, save] = wrapper.findAll<HTMLButtonElement>('.diagram-export footer button')
    expect(save!.element.disabled).toBe(true)
    await cancel!.trigger('click')
    expect(wrapper.find('.diagram-export').exists()).toBe(false)
  })
})

describe('DiagramTools: Vergrößern (infrastructure/24)', () => {
  it('sperrt den Knopf beim Aufbereiten und öffnet das Bild im Betrachter', async () => {
    const decoded = deferred<void>()
    vi.spyOn(HTMLImageElement.prototype, 'decode').mockReturnValue(decoded.promise)
    const { wrapper, button } = show()
    await button('.diagram-full').trigger('click')
    expect(button('.diagram-full').element.disabled).toBe(true)
    decoded.resolve()
    await flushPromises()
    expect(button('.diagram-full').element.disabled).toBe(false)
    expect(wrapper.findComponent({ name: 'ImageViewer' }).exists()).toBe(true)
  })

  it('meldet einen Fehler, wenn sich das Bild nicht aufbereiten lässt', async () => {
    vi.spyOn(HTMLImageElement.prototype, 'decode').mockRejectedValue(new Error('kaputt'))
    const { wrapper, button } = show()
    await button('.diagram-full').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role="status"]').text()).toBe(labels().failed)
    expect(wrapper.findComponent({ name: 'ImageViewer' }).exists()).toBe(false)
  })
})
