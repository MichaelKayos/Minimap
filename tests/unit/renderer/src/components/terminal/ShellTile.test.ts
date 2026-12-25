import { describe, expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import { nextTick } from 'vue'
import { mountWithApp } from '@tests/unit/mount'
import { useDragStore } from '@src/renderer/src/stores/drag'
import { useShellsStore, type ShellEntry } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import ShellPane from '@src/renderer/src/components/terminal/ShellPane.vue'
import ShellTile from '@src/renderer/src/components/terminal/ShellTile.vue'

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

  it('trägt „in der Anordnung“ und bringt per Klick den Workspace-Tab mit der Shell nach vorn (app-rahmen/92)', async () => {
    const { wrapper } = mountWithApp(ShellTile, { props: { shell: entry } })
    expect(wrapper.get('.in-layout').attributes('hidden')).toBeDefined()
    const view = useViewStore()
    const viewTabs = useViewTabsStore()
    void view.navigate([{ type: 'workspace' }, { type: 'open', content: { kind: 'shell', shell: '1' }, edge: 'right' }])
    void view.navigate({ type: 'grid' })
    await wrapper.vm.$nextTick()
    expect(wrapper.get('.in-layout').attributes('hidden')).toBeUndefined()
    expect(wrapper.get('.in-layout').text()).toBe('in der Anordnung')
    await wrapper.get('.open-session').trigger('click')
    expect(viewTabs.frontTab?.kind).toBe('workspace')
    expect(view.contentOf(view.activePane)).toEqual({ kind: 'shell', shell: '1' })
  })

  it('öffnet bei Mittelklick und Mod+Klick in einem festen Tab, der lose bleibt beim Raster (app-rahmen/92)', async () => {
    const { wrapper } = mountWithApp(ShellTile, { props: { shell: entry } })
    useShellsStore().shells = [entry]
    const view = useViewStore()
    const viewTabs = useViewTabsStore()
    await wrapper.trigger('auxclick', { button: 1 })
    await vi.waitFor(() => expect(viewTabs.tabList.map(({ kind }) => kind)).toEqual(['loose', 'kept']))
    expect(viewTabs.tabList[0]!.view).toEqual({ kind: 'grid' })
    expect(view.contentOf(view.activePane)).toEqual({ kind: 'shell', shell: '1' })
    // Ein zweites Mal kommt derselbe Tab nach vorn (ein Zuhause).
    await viewTabs.showTab(viewTabs.tabList[0]!.id)
    await wrapper.get('.open-session').trigger('click', { button: 0, ctrlKey: true, metaKey: true })
    await vi.waitFor(() => expect(viewTabs.frontTab?.kind).toBe('kept'))
    expect(viewTabs.tabList).toHaveLength(2)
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
  it('behält vor der Neustartsperre „Neu öffnen“ und fordert keinen Neustart an', async () => {
    const { wrapper, api } = mountWithApp(ShellPane, { props: { shellId: '1', pane: 'p1', current: true } })
    const shells = useShellsStore()
    shells.openNew()
    shells.exited('1', { kind: 'host-lost' })
    await nextTick()
    expect(wrapper.get('.reopen').text()).toBe('Neu öffnen')
    await wrapper.get('.reopen').trigger('click')
    expect(api.terminal.reconnect).not.toHaveBeenCalled()
  })

  it.each([
    ['de', 'Verbindung verloren', 'Neu verbinden'],
    ['en', 'connection lost', 'Reconnect']
  ] as const)('zeigt nach der Neustartsperre den Weg zurück (%s)', async (language, state, action) => {
    const { wrapper, api } = mountWithApp(ShellPane, { props: { shellId: '1', pane: 'p1', current: true }, language })
    const shells = useShellsStore()
    shells.openNew()
    shells.exited('1', { kind: 'host-lost', restartBlocked: true })
    await nextTick()
    expect(wrapper.get('.state-word').text()).toBe(state)
    expect(wrapper.get('.reopen').text()).toBe(action)
    expect(api.terminal.reconnect).not.toHaveBeenCalled()
    await wrapper.get('.reopen').trigger('click')
    expect(api.terminal.reconnect).toHaveBeenCalledOnce()
    expect(shells.byId('2')?.state).toBe('open')
  })

  it('Kopfzeile: Terminal-Zeichen, Titel, offen als Wort, Shell und Startordner; ✕ schließt das Feld', async () => {
    const { wrapper } = mountWithApp(ShellPane, { props: { shellId: '1', pane: 'p2', current: true } })
    const shells = useShellsStore()
    const view = useViewStore()
    void view.navigate([
      { type: 'workspace' },
      { type: 'open', content: { kind: 'file', path: 'a.md' }, edge: 'right' }
    ])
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
    await wrapper.setProps({ pane: shells.paneOf('1')! })
    await wrapper.get('.split-session').trigger('click')
    expect(useDragStore().pickerFor).toMatchObject({ pane: shells.paneOf('1') })
    expect(wrapper.find('.pane-more').exists()).toBe(true)
    expect(wrapper.get('button.close-pane').attributes('aria-label')).toBe('Feld schließen')
    expect(wrapper.find('.reopen').exists()).toBe(false)
    expect((wrapper.vm as unknown as { stage: HTMLElement }).stage.classList.contains('stage')).toBe(true)
    await wrapper.get('button.close-pane').trigger('click')
    expect(view.panes.map(({ content }) => content)).toEqual([{ kind: 'file', path: 'a.md' }])
    expect(shells.byId('1')?.state).toBe('open')
  })

  it('✕ leert das einzelne Shell-Feld, die Shell bleibt offen; das ⋯-Menü schließt das Terminal', async () => {
    const { wrapper, api } = mountWithApp(ShellPane, { props: { shellId: '1', pane: 'p1', current: true } })
    api.answer(contract.shell.program, () => ({ running: false }))
    const shells = useShellsStore()
    const view = useViewStore()
    const viewTabs = useViewTabsStore()
    // Im Workspace-Tab (app-rahmen/92); allein im losen Tab ginge das Feld mit.
    await viewTabs.showWorkspace()
    shells.openNew()
    await nextTick()
    expect(view.isSplit).toBe(false)
    await wrapper.get('button.close-pane').trigger('click')
    // Das einzige Feld bleibt als leeres Feld stehen.
    expect(view.panes.map(({ content }) => content)).toEqual([undefined])
    expect(shells.byId('1')?.state).toBe('open')
    expect(api.shell.program).not.toHaveBeenCalled()
    expect(api.shell.forget).not.toHaveBeenCalled()

    await shells.show('1')
    await wrapper.setProps({ pane: view.activePane! })
    await wrapper.get('.pane-more').trigger('click')
    const close = wrapper.findAll('[role="menuitem"]').find((item) => item.text() === 'Terminal schließen')!
    await close.trigger('click')
    await vi.waitFor(() => expect(shells.shells).toEqual([]))
    expect(api.shell.forget).toHaveBeenCalledExactlyOnceWith({ shellId: '1' })
    expect(view.layout).toBeUndefined()
  })

  it('beendet: Zustand mit Code, vorn „Neu öffnen“ für eine neue Shell im selben Feld (terminal/43)', async () => {
    const { wrapper, api } = mountWithApp(ShellPane, { props: { shellId: '1', pane: 'p1', current: true } })
    const shells = useShellsStore()
    const view = useViewStore()
    shells.openNew()
    shells.exited('1', { kind: 'exited', code: 1, beforeOutput: false, killed: false })
    await nextTick()
    expect(wrapper.get('.state-word').text()).toBe('beendet (Code 1)')
    await wrapper.get('.reopen').trigger('click')
    expect(api.shell.forget).toHaveBeenCalledExactlyOnceWith({ shellId: '1' })
    expect(view.contentOf(view.activePane)).toEqual({ kind: 'shell', shell: '2' })
  })
})

describe('ShellTile: Ende und Schließen (terminal/43)', () => {
  it('offen: ✕ „Terminal schließen“, ohne „Schließen“ und „Neu öffnen“', async () => {
    const { wrapper, api } = mountWithApp(ShellTile, { props: { shell: entry } })
    api.answer(contract.shell.program, () => ({ running: false }))
    const shells = useShellsStore()
    shells.shells = [entry]
    expect(wrapper.get('.close-shell').attributes('aria-label')).toBe('Terminal schließen')
    expect(wrapper.find('.ended-actions').exists()).toBe(false)
    await wrapper.get('.close-shell').trigger('click')
    await vi.waitFor(() => expect(shells.shells).toEqual([]))
    expect(api.shell.forget).toHaveBeenCalledExactlyOnceWith({ shellId: '1' })
  })

  it('beendet: das Ende als Wort, ✕ und „Neu öffnen“; ein Klick darauf öffnet die Kachel nicht', async () => {
    const ended: ShellEntry = { ...entry, state: 'ended', end: { kind: 'signal', signal: 9 } }
    const { wrapper, api } = mountWithApp(ShellTile, { props: { shell: ended } })
    const shells = useShellsStore()
    const view = useViewStore()
    // Wie im Fenster: Die Nummer vergab der Store, die Shell steht in keinem Feld.
    shells.openNew()
    void view.navigate({ type: 'leave' })
    shells.exited('1', { kind: 'exited', code: 0, signal: 9, beforeOutput: false, killed: false })
    expect(wrapper.get('.state-word').text()).toBe('beendet (Signal 9)')
    expect(wrapper.findAll('.tile-meta button').map((one) => one.text())).toEqual(['Neu öffnen'])
    expect(wrapper.find('.close-shell').exists()).toBe(true)
    await wrapper.get('.reopen').trigger('click')
    expect(api.shell.forget).toHaveBeenCalledExactlyOnceWith({ shellId: '1' })
    expect(shells.shells.map(({ id, state }) => ({ id, state }))).toEqual([{ id: '2', state: 'open' }])
    expect(view.layout).toBeUndefined()
  })

  it('✕ einer beendeten Kachel fragt nicht und vergisst sie', async () => {
    const ended: ShellEntry = { ...entry, state: 'ended', end: { kind: 'lost' } }
    const { wrapper, api } = mountWithApp(ShellTile, { props: { shell: ended } })
    const shells = useShellsStore()
    shells.shells = [ended]
    expect(wrapper.get('.state-word').text()).toBe('Verbindung verloren')
    await wrapper.get('.close-shell').trigger('click')
    await vi.waitFor(() => expect(shells.shells).toEqual([]))
    expect(api.shell.program).not.toHaveBeenCalled()
    expect(api.shell.forget).toHaveBeenCalledExactlyOnceWith({ shellId: '1' })
  })
})
