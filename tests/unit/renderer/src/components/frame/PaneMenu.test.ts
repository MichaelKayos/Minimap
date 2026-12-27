import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PaneMenu from '@src/renderer/src/components/frame/PaneMenu.vue'
import { setPaneLocked, single, split } from '@src/renderer/src/frame/layout'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewPanesStore } from '@src/renderer/src/stores/view-panes'
import { mountWithApp } from '@tests/unit/mount'

const file = (path: string) => ({ kind: 'file' as const, path })

async function mountPane(durable = false) {
  const { wrapper } = mountWithApp(PaneMenu, { props: { pane: 'p1' }, attach: true })
  const view = useViewStore()
  const layout = setPaneLocked(split(single('a', file('eins.md')), 'a', 'right', 'b', file('zwei.md')), 'b', true)
  await view.switchWorkspace(durable ? { ...layout, durable: true } : layout)
  await wrapper.setProps({ pane: view.panes[0]!.id })
  return { wrapper, view }
}

describe('Feld verschieben (app-rahmen/45)', () => {
  it('verschiebt dasselbe Feld an die gewählte Seite eines anderen Feldes', async () => {
    const { wrapper, view } = await mountPane()
    const [source, target] = view.panes
    await wrapper.get('button.pane-more').trigger('click')
    await wrapper.get('[data-command="pane-move"]').trigger('click')
    const dialog = wrapper.get('dialog')
    expect(dialog.get('h1').text()).toBe('Feld verschieben')
    const [destination, edge] = dialog.findAll('select')
    expect(destination!.findAll('option').map((option) => option.text())).toEqual(['Workspace-Rand', 'zwei.md'])
    await destination!.setValue(target!.id)
    await edge!.setValue('right')
    await dialog.get('form').trigger('submit')
    await flushPromises()
    expect(view.panes).toEqual([target, source])
    expect(view.activePane).toBe(source?.id)
    expect(view.paneMoves).toBe(1)
    expect(wrapper.find('dialog').exists()).toBe(false)
    wrapper.unmount()
  })

  it('verteilt feste Felder gleichmäßig, ohne ihre IDs oder den Fokus zu ändern', async () => {
    const { wrapper, view } = await mountPane(true)
    useViewPanesStore().moveDivider([], 0, 68, () => 0)
    const active = view.activePane
    const fields = view.panes
    await wrapper.get('button.pane-more').trigger('click')

    await wrapper.get('[data-command="pane-balance"]').trigger('click')

    expect(view.layout?.root).toMatchObject({ shares: [50, 50] })
    expect(view.panes).toEqual(fields)
    expect(view.activePane).toBe(active)
    wrapper.unmount()
  })

  it('bietet den Workspace-Rand an und bewahrt beim Abbruch Anordnung und Fokus', async () => {
    const { wrapper, view } = await mountPane()
    const before = view.layout
    const more = wrapper.get<HTMLButtonElement>('button.pane-more')
    await more.trigger('click')
    await wrapper.get('[data-command="pane-move"]').trigger('click')
    const dialog = wrapper.get('dialog')
    expect(dialog.get<HTMLSelectElement>('select').element.value).toBe('root')
    await dialog.trigger('cancel')
    expect(wrapper.find('dialog').exists()).toBe(false)
    expect(view.layout).toBe(before)
    expect(view.paneMoves).toBe(0)
    expect(document.activeElement).toBe(more.element)
    wrapper.unmount()
  })

  it('bietet in einer angewandten Vorlage Verschieben und Teilen wie überall', async () => {
    const { wrapper } = await mountPane(true)
    await wrapper.get('button.pane-more').trigger('click')
    expect(wrapper.find('[data-command="pane-move"]').exists()).toBe(true)
    expect(wrapper.find('[data-command="pane-split-right"]').exists()).toBe(true)
    wrapper.unmount()
  })
})
