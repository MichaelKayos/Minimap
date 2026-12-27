import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import PaneMenu from '@src/renderer/src/components/frame/PaneMenu.vue'
import type { Content } from '@src/renderer/src/frame/layout'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import { useViewOpenStore } from '@src/renderer/src/stores/view-open'
import { mountWithApp } from '@tests/unit/mount'

/** „In Tab verschieben …“ im ⋯-Menü eines Felds (app-rahmen/100). */

const file = (path: string): Content => ({ kind: 'file', path })

/** Zwei Workspace-Tabs, ein loser mit dem Board dahinter; vorn der zweite Workspace-Tab mit zwei Dateien. */
async function mountMenu() {
  const { wrapper } = mountWithApp(PaneMenu, { props: { pane: 'p1' }, attach: true })
  const view = useViewStore()
  const viewTabs = useViewTabsStore()
  const viewOpen = useViewOpenStore()
  await viewTabs.showWorkspace()
  await viewOpen.open(file('a.md'))
  const first = viewTabs.frontTab!.id
  await view.navigate({ type: 'board', feature: 'f' })
  await viewTabs.newWorkspaceTab()
  await viewOpen.open(file('b.md'))
  await viewOpen.open(file('c.md'))
  const pane = viewTabs.paneOfFile('c.md')!
  await wrapper.setProps({ pane })
  return { wrapper, view, first, second: viewTabs.frontTab!.id, pane }
}

const entries = (wrapper: Awaited<ReturnType<typeof mountMenu>>['wrapper']) =>
  wrapper.findAll('[role="menu"][aria-label="In Tab verschieben"] [role="menuitem"]')

describe('In Tab verschieben (app-rahmen/100)', () => {
  it('bietet die anderen Workspace-Tabs und „Neuer Workspace-Tab“, nicht den losen und nicht den eigenen', async () => {
    const { wrapper } = await mountMenu()
    await wrapper.get('button.pane-more').trigger('click')
    expect(wrapper.get('[data-command="pane-move-tab"]').text()).toBe('In Tab verschieben …')
    await wrapper.get('[data-command="pane-move-tab"]').trigger('click')
    expect(entries(wrapper).map((entry) => entry.text())).toEqual(['Workspace', 'Neuer Workspace-Tab'])
    wrapper.unmount()
  })

  it('per Tastatur: Der erste Eintrag hat den Fokus, Pfeil und Enter wählen; das Ziel kommt nach vorn', async () => {
    const { wrapper, view, first, pane } = await mountMenu()
    await wrapper.get('button.pane-more').trigger('click')
    await wrapper.get('[data-command="pane-move-tab"]').trigger('click')
    await flushPromises()
    const [target, fresh] = entries(wrapper)
    expect(document.activeElement).toBe(target!.element)
    await target!.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(fresh!.element)
    await fresh!.trigger('keydown', { key: 'ArrowUp' })
    // Enter auf einem Knopf löst im Browser einen Klick aus.
    await target!.trigger('click')
    await flushPromises()
    expect(useViewTabsStore().frontTab!.id).toBe(first)
    expect(view.panes.map(({ content }) => content)).toEqual([file('a.md'), file('c.md')])
    expect(view.activePane).toBe(pane)
    expect(entries(wrapper)).toHaveLength(0)
    wrapper.unmount()
  })

  it('„Neuer Workspace-Tab“ legt einen an, rechts neben dem vorderen, mit dem Feld darin', async () => {
    const { wrapper, view, second } = await mountMenu()
    const before = useViewTabsStore().tabs.list.length
    await wrapper.get('button.pane-more').trigger('click')
    await wrapper.get('[data-command="pane-move-tab"]').trigger('click')
    await entries(wrapper).at(-1)!.trigger('click')
    await flushPromises()
    expect(useViewTabsStore().tabs.list).toHaveLength(before + 1)
    const at = useViewTabsStore().tabs.list.findIndex(({ id }) => id === second)
    expect(useViewTabsStore().tabs.list[at + 1]!.id).toBe(useViewTabsStore().frontTab!.id)
    expect(view.panes.map(({ content }) => content)).toEqual([file('c.md')])
    wrapper.unmount()
  })

  it('Esc schließt die Ziele, ändert nichts und gibt den Fokus an ⋯ zurück', async () => {
    const { wrapper, second } = await mountMenu()
    const tabs = useViewTabsStore().tabs
    const more = wrapper.get<HTMLButtonElement>('button.pane-more')
    await more.trigger('click')
    await wrapper.get('[data-command="pane-move-tab"]').trigger('click')
    await flushPromises()
    await entries(wrapper)[0]!.trigger('keydown', { key: 'Escape' })
    await flushPromises()
    expect(entries(wrapper)).toHaveLength(0)
    expect(useViewTabsStore().tabs).toBe(tabs)
    expect(useViewTabsStore().frontTab!.id).toBe(second)
    expect(document.activeElement).toBe(more.element)
    wrapper.unmount()
  })
})
