import { describe, it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { mountWithApp } from '@tests/unit/mount'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { renderMarkdownFile } from '@src/renderer/src/preview/markdown'
import DocumentLayout from '@src/renderer/src/components/preview/DocumentLayout.vue'
import { useEntryMenuStore } from '@src/renderer/src/stores/entry-menu'
import FilePreview from '@src/renderer/src/components/preview/FilePreview.vue'
import { sourceEditor, text } from './file-preview.testutil'

vi.mock('@src/renderer/src/preview/renderer', () => ({
  createRenderer: (done: (job: unknown, result: unknown) => void) => ({
    render: async (job: { text: string }) => done(job, await renderMarkdownFile(job.text, 'de')),
    close: vi.fn()
  })
}))

const source = '# Plan\n\n## Titel\n\nEins\n\n#### Tiefe\n\nZwei\n\n## Titel\n\nDrei'
const path = 'Plan.md'
async function openFile(pinia = createPinia(), file = path) {
  setActivePinia(pinia)
  const { wrapper, api } = mountWithApp(FilePreview, {
    props: { pane: 'p1', path: file },
    pinia,
    attach: true,
    stubs: { teleport: false }
  })
  api.emit('preview.update', { slot: 'p1', path: file, preview: text(source) })
  await flushPromises()
  await vi.waitFor(() => expect(wrapper.find('article h2').exists()).toBe(true), { timeout: 10000 })
  return { wrapper, api, pinia }
}

describe('Abschnittsaktionen in der Datei', () => {
  it('merkt die Faltung je Datei und kopiert auch den verborgenen Quelltext', async () => {
    const { wrapper, api, pinia } = await openFile()
    api.clipboard.writeText.mockResolvedValue({ ok: true })
    await wrapper.get('h2 .section-fold').trigger('click')
    expect(wrapper.get('h4').isVisible()).toBe(false)
    expect(wrapper.get('h2 .count').attributes('data-count')).toBe('1')
    expect(wrapper.findAll('h2')[1]!.isVisible()).toBe(true)
    await wrapper.get('h2 .section-more').trigger('click')
    await wrapper.get('.copy-section').trigger('click')
    expect(api.clipboard.writeText).toHaveBeenCalledWith('## Titel\n\nEins\n\n#### Tiefe\n\nZwei\n\n')
    expect(api.settings.set).toHaveBeenCalledWith(expect.objectContaining({ key: 'markdownFolds' }))
    expect(api.preview.save).not.toHaveBeenCalled()
    wrapper.unmount()
    const other = await openFile(pinia, 'Andere.md')
    expect(other.wrapper.get('h4').isVisible()).toBe(true)
    other.wrapper.unmount()
    const again = await openFile(pinia)
    expect(again.wrapper.get('h4').isVisible()).toBe(false)
    again.wrapper.unmount()
  })

  it('öffnet bei einem Sprung alle Vorfahren und behandelt doppelte Titel getrennt', async () => {
    const { wrapper, api } = await openFile()
    api.clipboard.writeText.mockResolvedValue({ ok: true })
    await wrapper.findAll('h2 .section-more')[1]!.trigger('click')
    await wrapper.get('.copy-section-link').trigger('click')
    expect(api.clipboard.writeText).toHaveBeenCalledWith('Plan.md#titel-1')
    await wrapper.get('dialog .fold-all').trigger('click')
    expect(wrapper.get('h4').isVisible()).toBe(false)
    useViewOpenStore().queueJump('p1', path, { line: 1, heading: 'tiefe' })
    await flushPromises()
    expect(wrapper.get('h4').isVisible()).toBe(true)
    expect(wrapper.get('h4 .section-fold').attributes('aria-expanded')).toBe('true')
    expect(wrapper.findAll('h2 .section-fold')[1]!.attributes('aria-expanded')).toBe('false')
    wrapper.unmount()
  })

  it('öffnet bei einem Suchtreffer im Text nur die betroffenen Abschnitte', async () => {
    const { wrapper } = await openFile()
    await wrapper.get('h1 .section-more').trigger('click')
    await wrapper.get('dialog .fold-all').trigger('click')
    const hit = wrapper.get('p[data-source-block="4"]')
    expect(hit.isVisible()).toBe(false)
    wrapper.getComponent(DocumentLayout).vm.reveal(hit.element)
    await flushPromises()
    expect(hit.isVisible()).toBe(true)
    expect(wrapper.get('p[data-source-block="6"]').isVisible()).toBe(false)
    wrapper.unmount()
  })

  it('fügt einen Zeilenverweis ohne Abschicken nur auf ausdrückliche Wahl ein', async () => {
    const { wrapper } = await openFile()
    const insert = vi.spyOn(useEntryMenuStore(), 'insertText').mockReturnValue(true)
    await wrapper.get('h2 .section-more').trigger('click')
    expect(insert).not.toHaveBeenCalled()
    await wrapper.get('.section-session').trigger('click')
    expect(insert).toHaveBeenCalledExactlyOnceWith('@Plan.md#L3-9 ')
    wrapper.unmount()
  })
  it('klappt bis zur Ebene ein und springt nach der Wahl zum richtigen Quelltext', async () => {
    const { wrapper } = await openFile()
    await wrapper.get('h1 .section-more').trigger('click')
    await wrapper.get('select.fold-level').setValue('2')
    expect(wrapper.get('h2').isVisible()).toBe(true)
    expect(wrapper.get('h4').isVisible()).toBe(false)
    await wrapper.findAll('h2 .section-more')[1]!.trigger('click')
    await wrapper.get('.section-source').trigger('click')
    await vi.dynamicImportSettled()
    const editor = await sourceEditor(wrapper)
    expect(editor.state.selection.main.head).toBe(source.lastIndexOf('## Titel'))
    wrapper.unmount()
  })
})

it('öffnet bei der Suche alle umgebenden Details und lässt benachbarte Hinweise geschlossen', async () => {
  const { wrapper, api } = await openFile()
  const nested =
    '<details><summary>Außen</summary>\n\n<details><summary>Innen</summary>\n\nFundstelle\n\n</details>\n\n</details>\n\n<details><summary>Nebenan</summary>Anderes</details>'
  api.emit('preview.update', { slot: 'p1', path, preview: text(nested, 'changed') })
  await flushPromises()
  await vi.waitFor(() => expect(wrapper.find('article details details p').exists()).toBe(true))
  const hit = wrapper.get('article details details p')
  wrapper.getComponent(DocumentLayout).vm.reveal(hit.element)
  expect(wrapper.findAll<HTMLDetailsElement>('article details').map((item) => item.element.open)).toEqual([
    true,
    true,
    false
  ])
  wrapper.unmount()
})

it('öffnet die Liste fehlerhafter Dokumentlinks aus der Leseleiste', async () => {
  const { wrapper, api } = await openFile()
  api.search.markdownSuggestions.mockResolvedValue({ files: [], documents: [], truncated: false })
  api.explorer.linkTarget.mockResolvedValue(null)
  api.emit('preview.update', { slot: 'p1', path, preview: text('[Kapitel](Fehlt.md)', 'neu') })
  await vi.waitFor(() => expect(wrapper.find('.reading-position .link-issues').exists()).toBe(true), { timeout: 10000 })
  await wrapper.get('.reading-position .link-issues').trigger('click')
  expect(wrapper.get<HTMLDetailsElement>('.wiki-issues').element.open).toBe(true)
  expect(document.activeElement).toBe(wrapper.get('.wiki-issues summary').element)
  wrapper.unmount()
})

it('folgt beim Scrollen der Überschriftenhierarchie und springt zum Elternabschnitt oder Anfang', async () => {
  const { wrapper } = await openFile()
  try {
    const body = wrapper.get<HTMLElement>('.body').element
    Object.defineProperties(body, { clientHeight: { value: 200 }, scrollHeight: { value: 1000, configurable: true } })
    vi.spyOn(body, 'getBoundingClientRect').mockReturnValue(new DOMRect(0, 40, 300, 200))
    const positions = [0, 150, 360, 920]
    const headings = wrapper.findAll('article h1,article h2,article h4')
    expect(headings).toHaveLength(4)
    headings.forEach((heading, index) =>
      vi
        .spyOn(heading.element, 'getBoundingClientRect')
        .mockImplementation(() => new DOMRect(0, 40 + positions[index]! - body.scrollTop, 280, 30))
    )
    const scroll = async (top: number) => {
      body.scrollTop = top
      body.dispatchEvent(new Event('scroll'))
      await flushPromises()
    }
    const trail = () => wrapper.findAll('.section-path button').map((item) => item.text())
    const progress = () => wrapper.get<HTMLProgressElement>('.reading-position progress').element.value
    await scroll(400)
    expect(trail()).toEqual(['Plan', 'Titel', 'Tiefe'])
    expect(progress()).toBe(50)
    await wrapper.findAll('.section-path button')[1]!.trigger('click')
    await flushPromises()
    expect(body.scrollTop).toBe(150)
    expect(document.activeElement).toBe(body)
    expect(trail()).toEqual(['Plan', 'Titel'])
    await scroll(800)
    expect(progress()).toBe(100)
    expect(trail()).toEqual(['Plan', 'Titel'])
    await wrapper.get('.document-start').trigger('click')
    await flushPromises()
    expect(body.scrollTop).toBe(0)
    expect(trail()).toEqual(['Plan'])
    Object.defineProperty(body, 'scrollHeight', { value: 200 })
    await scroll(0)
    expect(progress()).toBe(0)
  } finally {
    wrapper.unmount()
  }
})
