import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { Session } from '@src/shared/session'
import { useSessionsStore } from '@src/renderer/src/stores/sessions'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useViewTabsStore } from '@src/renderer/src/stores/view-tabs'
import SessionTree from '@src/renderer/src/components/sessions/SessionTree.vue'

const session = (id: string): Session =>
  ({
    id,
    title: `Titel ${id}`,
    status: 'free',
    location: 'background',
    lastActivity: Date.now(),
    archived: false
  }) as Session

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function tree(terminal: Record<string, unknown> = {}) {
  const { wrapper } = mountWithApp(SessionTree, { attach: true, api: { host: { id: 'linux' }, terminal } })
  mounted = wrapper
  useSessionsStore().sessions = [session('a')]
  await flushPromises()
  return { wrapper, view: useViewStore(), viewTabs: useViewTabsStore() }
}

const rowOf = (wrapper: VueWrapper, key: string) => wrapper.get(`[data-key="${key}"]`)
const kinds = (viewTabs: ReturnType<typeof useViewTabsStore>) => viewTabs.tabList.map(({ kind }) => kind)

describe('SessionTree: in neuem Tab öffnen (app-rahmen/92)', () => {
  it('Strg+Klick auf eine Session öffnet sie in einem festen Tab; der lose Tab bleibt beim Raster', async () => {
    const { wrapper, view, viewTabs } = await tree()
    await rowOf(wrapper, 's:a').trigger('click', { button: 0, ctrlKey: true })
    await flushPromises()
    expect(kinds(viewTabs)).toEqual(['loose', 'kept'])
    expect(viewTabs.tabList[0]!.view).toEqual({ kind: 'grid' })
    expect(view.contentOf(view.activePane)).toMatchObject({ kind: 'session', id: 'a' })
  })

  it('ein Mittelklick auf eine Session tut dasselbe; ein einfacher Klick meldet nur `open`', async () => {
    const { wrapper, viewTabs } = await tree()
    await rowOf(wrapper, 's:a').trigger('click', { button: 0 })
    await flushPromises()
    expect(wrapper.emitted('open')).toHaveLength(1)
    expect(kinds(viewTabs)).toEqual(['loose'])
    await rowOf(wrapper, 's:a').trigger('auxclick', { button: 1 })
    await flushPromises()
    expect(kinds(viewTabs)).toEqual(['loose', 'kept'])
    expect(wrapper.emitted('open')).toHaveLength(1)
  })

  it('ein Mittelklick auf ein Terminal öffnet es in einem festen Tab', async () => {
    const { wrapper, view, viewTabs } = await tree()
    const shells = useShellsStore()
    // Im losen Tab geöffnet, dann ersetzt ihn das Raster: Die Shell steht in keinem Tab mehr.
    shells.openNew()
    shells.opened('1', { ok: true, shell: 'bash', folder: '/home/a' })
    await view.navigate({ type: 'grid' })
    await flushPromises()
    expect(shells.paneOf('1')).toBeUndefined()
    await rowOf(wrapper, 'sh:1').trigger('auxclick', { button: 1 })
    await flushPromises()
    expect(kinds(viewTabs)).toEqual(['loose', 'kept'])
    expect(viewTabs.frontTab?.kind).toBe('kept')
    expect(view.contentOf(view.activePane)).toEqual({ kind: 'shell', shell: '1' })
  })

  it('„In neuem Tab öffnen“ im Menü einer Session', async () => {
    const { wrapper, viewTabs } = await tree()
    await rowOf(wrapper, 's:a').trigger('contextmenu')
    await flushPromises()
    const item = wrapper.findAll('[role="menuitem"]').find((one) => one.text() === 'In neuem Tab öffnen')!
    await item.trigger('click')
    await flushPromises()
    expect(kinds(viewTabs)).toEqual(['loose', 'kept'])
  })

  it('steht die Session in einem anderen Fenster, kommt sie dort nach vorn, und es entsteht kein Tab (Entscheidung 17)', async () => {
    const showElsewhere = vi.fn(() => Promise.resolve({ permit: 1 }))
    const focusElsewhere = vi.fn(() => Promise.resolve(true))
    const { wrapper, viewTabs } = await tree({ showElsewhere, focusElsewhere })
    await rowOf(wrapper, 's:a').trigger('click', { button: 0, ctrlKey: true })
    await flushPromises()
    await rowOf(wrapper, 's:a').trigger('auxclick', { button: 1 })
    await flushPromises()
    await rowOf(wrapper, 's:a').trigger('contextmenu')
    await flushPromises()
    await wrapper
      .findAll('[role="menuitem"]')
      .find((one) => one.text() === 'In neuem Tab öffnen')!
      .trigger('click')
    await flushPromises()
    expect(showElsewhere.mock.calls).toEqual([['a'], ['a'], ['a']])
    expect(focusElsewhere).toHaveBeenCalledTimes(3)
    expect(kinds(viewTabs)).toEqual(['loose'])
  })
})
