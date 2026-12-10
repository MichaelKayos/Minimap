import { describe, expect, it } from 'vitest'
import { nextTick } from 'vue'
import { mountWithApp } from '../../../../mount'
import { useDragStore } from '../../../../../../src/renderer/src/stores/drag'
import { useShellsStore, type ShellEntry } from '../../../../../../src/renderer/src/stores/shells'
import { useViewStore } from '../../../../../../src/renderer/src/stores/view'
import ShellPane from '../../../../../../src/renderer/src/components/terminal/ShellPane.vue'
import ShellTile from '../../../../../../src/renderer/src/components/terminal/ShellTile.vue'

const entry: ShellEntry = { id: '1', state: 'open', connected: true, shell: 'zsh', folder: '/Users/luis/minimap' }

describe('ShellTile (terminal/42)', () => {
  it('ist sichtbar ein Terminal mit „offen“ als Wort und ohne Ort; darunter klein der Startordner (terminal/47)', async () => {
    const { wrapper } = mountWithApp(ShellTile, { props: { shell: entry } })
    useShellsStore().shells = [entry]
    await nextTick()
    expect(wrapper.classes()).toEqual(expect.arrayContaining(['tile', 'shell', 'has-live']))
    expect(wrapper.classes()).not.toContain('session')
    expect(wrapper.find('.title svg').exists()).toBe(true)
    expect(wrapper.get('.open-session').text()).toBe('Terminal · minimap')
    expect(wrapper.get('.open-session').attributes('aria-label')).toBe('Terminal öffnen: Terminal · minimap')
    expect(wrapper.findAll('.facts > span').map((one) => one.text())).toEqual(['offen', 'zsh'])
    expect(wrapper.get('.folder').text()).toBe('minimap')
    expect(wrapper.get('.folder').attributes('title')).toBe('/Users/luis/minimap')
    expect(wrapper.find('.location').exists()).toBe(false)
    expect(wrapper.find('.status-word').exists()).toBe(false)
  })

  it('trägt „in der Anordnung“, sobald die Shell in einem Feld steht; ein Klick führt dorthin', async () => {
    const { wrapper } = mountWithApp(ShellTile, { props: { shell: entry } })
    expect(wrapper.get('.in-layout').attributes('hidden')).toBeDefined()
    const view = useViewStore()
    view.dispatch({ type: 'show', content: { kind: 'shell', shell: '1' } })
    view.park()
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.in-layout').attributes('hidden')).toBeUndefined()
    expect(wrapper.get('.in-layout').text()).toBe('in der Anordnung')
    await wrapper.get('.open-session').trigger('click')
    expect(view.contentOf(view.activePane)).toEqual({ kind: 'shell', shell: '1' })
  })

  it('meldet die Stelle für sein Terminal', async () => {
    const { wrapper } = mountWithApp(ShellTile, { props: { shell: entry } })
    await wrapper.vm.$nextTick()
    const [id, element] = wrapper.emitted<[string, HTMLElement]>('slot')![0]!
    expect(id).toBe('1')
    expect(element.classList.contains('live')).toBe(true)
  })
})

describe('ShellPane (terminal/42)', () => {
  it('Kopfzeile: Terminal-Zeichen, Titel, offen als Wort, Shell und Startordner; ✕ schließt nur das Feld', async () => {
    const { wrapper } = mountWithApp(ShellPane, { props: { shellId: '1', pane: 'p2', current: true } })
    const shells = useShellsStore()
    const view = useViewStore()
    view.dispatch({ type: 'show', content: { kind: 'file', path: 'a.md' } })
    shells.openNew()
    shells.opened('1', { ok: true, shell: 'pwsh', folder: 'C:\\arbeit\\minimap' })
    await wrapper.vm.$nextTick()
    expect(wrapper.find('h1 svg').exists()).toBe(true)
    expect(wrapper.get('h1').text()).toBe('Terminal · minimap')
    // Der Startordner relativ zur Umgebung (terminal/47), der volle Pfad im Tooltip.
    expect(wrapper.findAll('.facts > span').map((one) => one.text())).toEqual(['offen', 'pwsh', 'minimap'])
    expect(wrapper.get('.folder').attributes('title')).toBe('C:\\arbeit\\minimap')
    expect(wrapper.find('.maximize-pane').exists()).toBe(true)
    // „Daneben“ wie bei einer Session: das Raster-Popup neben diesem Feld (Entscheidung 21).
    await wrapper.get('.split-session').trigger('click')
    expect(useDragStore().pickerFor).toMatchObject({ pane: 'p2' })
    expect(wrapper.find('.pane-more').exists()).toBe(true)
    expect(wrapper.get('button.close-pane').attributes('aria-label')).toBe('Feld schließen')
    expect((wrapper.vm as unknown as { stage: HTMLElement }).stage.classList.contains('stage')).toBe(true)
  })
})
