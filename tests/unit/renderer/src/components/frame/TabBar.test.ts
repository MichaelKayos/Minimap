import { describe, expect, it } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useWorkspaceLibraryStore } from '@src/renderer/src/stores/workspace-library'
import TabBar from '@src/renderer/src/components/frame/TabBar.vue'

/** Drei Tabs: der lose mit dem Raster, ein fester mit dem Archiv, vorn ein Workspace-Tab mit leerem Feld. */
async function mountBar() {
  const mounted = mountWithApp(TabBar, { attach: true })
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  await viewTabs.openInNewTab({ view: { kind: 'archive' } })
  await viewTabs.showWorkspace()
  await flushPromises()
  return { ...mounted, view }
}

const tabsOf = (wrapper: Awaited<ReturnType<typeof mountBar>>['wrapper']) => wrapper.findAll('[role="tab"]')

describe('TabBar (app-rahmen/92)', () => {
  it('ist eine tablist; jeder Tab nennt Titel, Art und „Tab n von m“', async () => {
    const { wrapper } = await mountBar()
    expect(wrapper.get('[role="tablist"]').attributes('aria-label')).toBe('Tabs')
    expect(tabsOf(wrapper).map((tab) => tab.attributes('aria-label'))).toEqual([
      'Sessions, loser Tab, Tab 1 von 3',
      'Archiv, Tab, Tab 2 von 3',
      'Workspace, 1 Feld, Tab 3 von 3'
    ])
    expect(tabsOf(wrapper).map((tab) => tab.attributes('aria-selected'))).toEqual(['false', 'false', 'true'])
  })

  it('nennt im Tooltip nur den Titel; Art und Stelle stehen im Namen für Vorleser', async () => {
    const { wrapper } = await mountBar()
    expect(tabsOf(wrapper).map((tab) => tab.attributes('title'))).toEqual(['Sessions', 'Archiv', 'Workspace'])
  })

  it('jeder Tab steuert den Hauptbereich (`tabpanel`) und hat eine eigene ID, auf die er zeigt', async () => {
    const { wrapper } = await mountBar()
    const ids = tabsOf(wrapper).map((tab) => tab.attributes('id'))
    expect(new Set(ids).size).toBe(3)
    expect(ids.every((id) => id?.startsWith('main-tab-'))).toBe(true)
    expect(tabsOf(wrapper).every((tab) => tab.attributes('aria-controls') === 'main-tabpanel')).toBe(true)
  })

  it('steht auch mit nur einem Tab', async () => {
    const { wrapper } = mountWithApp(TabBar)
    await flushPromises()
    expect(tabsOf(wrapper)).toHaveLength(1)
    expect(tabsOf(wrapper)[0]!.attributes('aria-label')).toBe('Sessions, loser Tab, Tab 1 von 1')
  })

  it('setzt den Titel des losen Tabs kursiv und gibt dem Workspace-Tab das Symbol der Teilung', async () => {
    const { wrapper } = await mountBar()
    const [loose, kept, workspace] = tabsOf(wrapper)
    expect(loose!.classes()).toContain('loose')
    expect(kept!.classes()).not.toContain('loose')
    expect(workspace!.find('.tab-icon').exists()).toBe(true)
    expect(loose!.find('.tab-icon').exists()).toBe(false)
  })

  it('hat einen Tabstopp: den vorderen Tab', async () => {
    const { wrapper } = await mountBar()
    expect(tabsOf(wrapper).map((tab) => tab.attributes('tabindex'))).toEqual(['-1', '-1', '0'])
    expect(wrapper.findAll('.tab-close').every((button) => button.attributes('tabindex') === '-1')).toBe(true)
  })

  it('wandert mit ←/→ im Kreis und mit Pos1/Ende, ohne den Tab zu wechseln', async () => {
    const { wrapper } = await mountBar()
    const front = useViewTabsStore().frontTab?.id
    await tabsOf(wrapper)[2]!.trigger('keydown', { key: 'ArrowRight' })
    await flushPromises()
    expect(document.activeElement).toBe(tabsOf(wrapper)[0]!.element)
    expect(tabsOf(wrapper).map((tab) => tab.attributes('tabindex'))).toEqual(['0', '-1', '-1'])
    await tabsOf(wrapper)[0]!.trigger('keydown', { key: 'ArrowLeft' })
    await flushPromises()
    expect(document.activeElement).toBe(tabsOf(wrapper)[2]!.element)
    await tabsOf(wrapper)[2]!.trigger('keydown', { key: 'Home' })
    await flushPromises()
    expect(document.activeElement).toBe(tabsOf(wrapper)[0]!.element)
    await tabsOf(wrapper)[0]!.trigger('keydown', { key: 'End' })
    await flushPromises()
    expect(document.activeElement).toBe(tabsOf(wrapper)[2]!.element)
    expect(useViewTabsStore().frontTab?.id).toBe(front)
  })

  it('zeigt den Tab mit Enter oder Leertaste; der Fokus bleibt auf ihm', async () => {
    const { wrapper, view } = await mountBar()
    await tabsOf(wrapper)[1]!.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(view.view).toEqual({ kind: 'archive' })
    expect(document.activeElement).toBe(tabsOf(wrapper)[1]!.element)
    await tabsOf(wrapper)[0]!.trigger('keydown', { key: ' ' })
    await flushPromises()
    expect(view.view).toEqual({ kind: 'grid' })
  })

  it('zeigt den Tab beim Klick', async () => {
    const { wrapper, view } = await mountBar()
    await tabsOf(wrapper)[1]!.trigger('click')
    await flushPromises()
    expect(view.view).toEqual({ kind: 'archive' })
  })

  it('schließt mit Entf und gibt den Fokus an den vorderen Tab', async () => {
    const { wrapper } = await mountBar()
    await tabsOf(wrapper)[2]!.trigger('keydown', { key: 'Delete' })
    await flushPromises()
    expect(useViewTabsStore().tabList.map(({ kind }) => kind)).toEqual(['loose', 'kept'])
    const front = wrapper.get(`[data-tab="${useViewTabsStore().frontTab?.id}"]`)
    expect(document.activeElement).toBe(front.element)
  })

  it('schließt mit ✕ und mit Mittelklick', async () => {
    const { wrapper } = await mountBar()
    await tabsOf(wrapper)[1]!.get('.tab-close').trigger('click')
    await flushPromises()
    expect(useViewTabsStore().tabList.map(({ kind }) => kind)).toEqual(['loose', 'workspace'])
    await tabsOf(wrapper)[0]!.trigger('auxclick', { button: 1 })
    await flushPromises()
    expect(useViewTabsStore().tabList.map(({ kind }) => kind)).toEqual(['workspace'])
  })

  it('behält den losen Tab per Doppelklick; an festen Tabs tut er nichts', async () => {
    const { wrapper } = await mountBar()
    await tabsOf(wrapper)[1]!.trigger('dblclick')
    await tabsOf(wrapper)[0]!.trigger('dblclick')
    await flushPromises()
    expect(useViewTabsStore().tabList.map(({ kind }) => kind)).toEqual(['kept', 'kept', 'workspace'])
    expect(tabsOf(wrapper)[0]!.classes()).not.toContain('loose')
  })

  it('öffnet mit Umschalt+F10 das Menü: „Tab behalten“ nur am losen Tab, „Tab schließen“ an jedem', async () => {
    const { wrapper } = await mountBar()
    await tabsOf(wrapper)[0]!.trigger('keydown', { key: 'F10', shiftKey: true })
    await flushPromises()
    const menu = wrapper.get('[role="menu"]')
    expect(menu.attributes('aria-label')).toBe('Aktionen für Sessions')
    expect(menu.findAll('[role="menuitem"]').map((item) => item.text())).toEqual([
      'Tab behalten',
      'Andere Tabs schließen',
      'Tab schließen'
    ])
    expect(document.activeElement).toBe(menu.findAll('[role="menuitem"]')[0]!.element)
    await menu.findAll('[role="menuitem"]')[0]!.trigger('click')
    await flushPromises()
    expect(useViewTabsStore().tabList[0]!.kind).toBe('kept')
    expect(wrapper.find('[role="menu"]').exists()).toBe(false)

    await tabsOf(wrapper)[2]!.trigger('contextmenu')
    await flushPromises()
    expect(wrapper.findAll('[role="menuitem"]').map((item) => item.text())).toEqual([
      'Als Workspace speichern …',
      'Andere Tabs schließen',
      'Tab schließen'
    ])
    await wrapper.findAll('[role="menuitem"]').at(-1)!.trigger('click')
    await flushPromises()
    expect(useViewTabsStore().tabList.map(({ kind }) => kind)).toEqual(['kept', 'kept'])
  })
})

describe('TabBar: Workspace-Tabs (app-rahmen/93)', () => {
  /** Die Bibliothek mit „Review“, geladen; der vordere Workspace-Tab gehört zu ihm. */
  async function withSaved() {
    const mounted = await mountBar()
    const library = useWorkspaceLibraryStore()
    library.views = [{ id: 'w1', name: 'Review', layout: { root: { kind: 'pane' }, active: 0 } }]
    library.ready = true
    useViewTabsStore().linkTab(useViewTabsStore().frontTab!.id, 'w1')
    await flushPromises()
    return { ...mounted, library }
  }

  it('„+“ öffnet einen leeren, unbenannten Workspace-Tab „Workspace 2“ rechts neben dem vorderen', async () => {
    const { wrapper } = await mountBar()
    const plus = wrapper.get('button.tab-new')
    expect(plus.attributes('aria-label')).toBe('Neuer Workspace-Tab')
    await plus.trigger('click')
    await flushPromises()
    expect(tabsOf(wrapper).map((tab) => tab.text())).toEqual(['Sessions', 'Archiv', 'Workspace', 'Workspace 2'])
    expect(useViewTabsStore().frontTab).toMatchObject({ kind: 'workspace', number: 2 })
  })

  it('ein gespeicherter Workspace-Tab heißt wie in der Bibliothek und folgt dem Umbenennen', async () => {
    const { wrapper, library } = await withSaved()
    expect(tabsOf(wrapper)[2]!.attributes('aria-label')).toBe('Review, Workspace, 1 Feld, Tab 3 von 3')
    library.views = [{ ...library.views[0]!, name: 'Prüfen' }]
    await flushPromises()
    expect(tabsOf(wrapper)[2]!.text()).toBe('Prüfen')
  })

  it('am gespeicherten Tab: „Umbenennen …“ im Menü und per Doppelklick, nicht „Als Workspace speichern …“', async () => {
    const { wrapper } = await withSaved()
    await tabsOf(wrapper)[2]!.trigger('contextmenu')
    await flushPromises()
    expect(wrapper.findAll('[role="menuitem"]').map((item) => item.text())).toEqual([
      'Umbenennen …',
      'Andere Tabs schließen',
      'Tab schließen'
    ])
    await wrapper.get('[role="menuitem"]').trigger('click')
    await flushPromises()
    expect(document.querySelector<HTMLInputElement>('.workspace-name input')?.value).toBe('Review')
    document.querySelector<HTMLButtonElement>('.workspace-name .close')?.click()
    await flushPromises()
    expect(document.querySelector('.workspace-name')).toBeNull()
    await tabsOf(wrapper)[2]!.trigger('dblclick')
    await flushPromises()
    expect(document.querySelector('#workspace-name-title')?.textContent).toBe('Umbenennen')
    document.querySelector<HTMLButtonElement>('.workspace-name .close')?.click()
    await flushPromises()
  })

  it('„Als Workspace speichern …“ fragt nach dem Namen des unbenannten Tabs', async () => {
    const { wrapper } = await mountBar()
    useWorkspaceLibraryStore().ready = true
    await tabsOf(wrapper)[2]!.trigger('contextmenu')
    await flushPromises()
    await wrapper.get('[role="menuitem"]').trigger('click')
    await flushPromises()
    expect(document.querySelector('#workspace-name-title')?.textContent).toBe('Als Ansicht speichern')
    expect(document.querySelector<HTMLInputElement>('.workspace-name input')?.value).toBe('')
  })

  it('„Andere Tabs schließen“ lässt nur diesen Tab', async () => {
    const { wrapper } = await mountBar()
    await tabsOf(wrapper)[1]!.trigger('contextmenu')
    await flushPromises()
    const others = wrapper.findAll('[role="menuitem"]').find((item) => item.text() === 'Andere Tabs schließen')!
    await others.trigger('click')
    await flushPromises()
    expect(useViewTabsStore().tabList.map(({ kind, front }) => [kind, front])).toEqual([['kept', true]])
  })
})
