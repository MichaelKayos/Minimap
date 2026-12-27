import { describe, expect, it, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { open } from './file-preview.testutil'
const worker = vi.hoisted(() => ({ render: vi.fn(), close: vi.fn() }))
vi.mock('@src/renderer/src/preview/renderer', () => ({ createRenderer: () => worker }))

const path = 'docs/pegel.md'
const preview = {
  kind: 'text',
  text: 'Start' + 'a'.repeat(160000) + 'Ende',
  truncated: false,
  hash: 'h',
  markdownMode: 'large'
} as const

describe('Große Markdown-Dateien', () => {
  it.each(['large', 'deferred'] as const)(
    'springt in %s über Abschnittsgrenzen zu Zeilen und eindeutigen Überschriften',
    async (markdownMode) => {
      const text =
        '## Ziel\r\n' +
        ('x'.repeat(260) + '\r\n').repeat(4198) +
        'Anfang\r\nEnde\r\n' +
        '~~~\r\n## Ziel\r\n~~~\r\n' +
        'z'.repeat(66000) +
        '\r\n## **Ziel**\r\n'
      const { wrapper, pinia } = await open({ ...preview, text, markdownMode }, { path })
      const viewOpen = useViewOpenStore(pinia)
      viewOpen.queueJump('p1', path, { line: 4200, endLine: 4201 })
      await flushPromises()
      expect(wrapper.get('mark').text()).toMatch(/^Anfang\r?\nEnde$/)
      expect(wrapper.get('pre').text().length).toBeLessThanOrEqual(65536)
      expect(wrapper.find('textarea').exists()).toBe(false)
      viewOpen.queueJump('p1', path, { line: 1, heading: 'ziel-1' })
      await flushPromises()
      expect(wrapper.get('mark').text()).toBe('## **Ziel**')
      expect(viewOpen.jumpOf('p1')).toBeUndefined()
    }
  )
  it('erklärt unerreichbare Sprünge bei gekürzter Vorschau', async () => {
    const { wrapper, pinia } = await open({ ...preview, truncated: true }, { path })
    for (const target of [
      { line: 4200, endLine: 4200 },
      { line: 1, heading: 'weg' }
    ]) {
      useViewOpenStore(pinia).queueJump('p1', path, target)
      await flushPromises()
      expect(wrapper.get('.large-markdown [role="alert"]').text()).toContain('gekürzten Vorschau')
      expect(wrapper.find('mark').exists()).toBe(false)
    }
  })
  it('sucht auch außerhalb des sichtbaren Abschnitts und lässt keine Bearbeitung zu', async () => {
    const render = worker.render.mockClear()
    const { wrapper } = await open(preview, { path })
    expect(wrapper.text()).toContain('Nur lesen')
    expect(wrapper.text()).toContain('1 MiB')
    expect(wrapper.text()).toContain('Start')
    expect(wrapper.text()).not.toContain('Ende')
    expect(wrapper.find('textarea').exists()).toBe(false)
    await wrapper.get('input[type="search"]').setValue('Ende')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('mark').text()).toBe('Ende')
    expect(render).not.toHaveBeenCalled()
  })

  it('zeigt bis 5 MiB zuerst Text und rendert auf Wunsch nur den Abschnitt', async () => {
    const render = worker.render.mockClear()
    const { wrapper } = await open({ ...preview, markdownMode: 'deferred' }, { path })
    expect(wrapper.text()).toContain('Start')
    expect(render).not.toHaveBeenCalled()
    await wrapper.get('.large-markdown .render').trigger('click')
    expect(render).toHaveBeenCalledExactlyOnceWith(
      expect.objectContaining({ kind: 'markdown', text: expect.stringMatching(/^Starta+$/) })
    )
    await wrapper.get('.large-markdown .render').trigger('click')
    expect(wrapper.find('pre').exists()).toBe(true)
  })

  it('findet einen Treffer über die Abschnittsgrenze und teilt kein Zeichen', async () => {
    const { wrapper } = await open({ ...preview, text: 'x'.repeat(65535) + '🌊Pegel' }, { path })
    expect(wrapper.get('pre').text()).toBe('x'.repeat(65535))
    await wrapper.get('input[type="search"]').setValue('x🌊Pegel')
    await wrapper.get('form').trigger('submit')
    expect(wrapper.get('mark').text()).toBe('x🌊Pegel')
  })

  it('beendet bei einem Dateiwechsel die ausstehende Darstellung', async () => {
    const { wrapper } = await open({ ...preview, markdownMode: 'deferred' }, { path })
    await wrapper.get('.large-markdown .render').trigger('click')
    worker.close.mockClear()
    wrapper.unmount()
    // Die Vorschau der Datei und ihr Abschnitt haben je einen eigenen Renderer.
    expect(worker.close).toHaveBeenCalledTimes(2)
  })

  it('beginnt nach externer Verkürzung wieder mit dem ersten Abschnitt als Text', async () => {
    const initial = { ...preview, markdownMode: 'deferred' } as const
    const { wrapper, send } = await open(initial, { path })
    await wrapper.get('input[type="search"]').setValue('Ende')
    await wrapper.get('form').trigger('submit')
    await wrapper.get('.large-markdown .render').trigger('click')
    expect(wrapper.get('.large-markdown .render').text()).toBe('Quelltext')
    await send({ ...initial, text: 'Neue Fassung', hash: 'neuer Stand' })
    expect(wrapper.get('pre').text()).toBe('Neue Fassung')
    expect(wrapper.get('.large-markdown .render').text()).toBe('Abschnitt darstellen')
    expect(wrapper.text()).toContain('Abschnitt 1 von 1')
  })

  it('kennzeichnet den Abbruch nach 20 MiB', async () => {
    const { wrapper } = await open({ ...preview, truncated: true }, { path })
    expect(wrapper.text()).toContain('20 MiB')
  })
})
