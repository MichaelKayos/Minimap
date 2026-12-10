import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import { useSidebarStore } from '../../../../../../src/renderer/src/stores/sidebar'
import SidePanel from '../../../../../../src/renderer/src/components/frame/SidePanel.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function panel() {
  const { wrapper } = mountWithApp(SidePanel, {
    props: { environmentName: 'demo', environmentPath: '/projekte/demo', narrow: false, place: 'grid' },
    api: {
      app: { sidebarTabs: () => Promise.resolve({ '/projekte/demo': 'sessions' }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    },
    stubs: { FileExplorer: true, SidebarResizer: true }
  })
  mounted = wrapper
  useSidebarStore().follow()
  await flushPromises()
  return wrapper
}

describe('SidePanel: Plus am Ende von „Alle Sessions“', () => {
  it('meldet „Neue Session mit Optionen“, nicht „Alle Sessions“', async () => {
    const wrapper = await panel()
    const add = wrapper.get('#sidebar-panel-sessions nav.views .view-line .add-session')
    expect(add.attributes('aria-label')).toBe('Neue Session mit Optionen …')
    await add.trigger('click')
    expect(wrapper.emitted('new-session-dialog')).toHaveLength(1)
    expect(wrapper.emitted('all-sessions')).toBeUndefined()
  })
})

describe('SidePanel: Plus neben „Features“', () => {
  it('meldet „Neues Feature“, nicht „Features“', async () => {
    const wrapper = await panel()
    const add = wrapper.get('#sidebar-panel-sessions nav.views .view-line .add-feature')
    expect(add.attributes('aria-label')).toBe('Neues Feature …')
    await add.trigger('click')
    expect(wrapper.emitted('new-feature')).toHaveLength(1)
    expect(wrapper.emitted('features')).toBeUndefined()
  })
})

describe('SidePanel: Reiter „Worktrees“ (worktree-management/09)', () => {
  it('dritter Reiter ohne Kürzel; ein Eintrag meldet die Ansicht des Worktrees', async () => {
    const wrapper = await panel()
    const tab = wrapper.get('#sidebar-tab-worktrees')
    expect(tab.text()).toBe('Worktrees')
    expect(tab.attributes('title')).toBe('Worktrees')
    expect(tab.attributes('aria-keyshortcuts')).toBeUndefined()
    await tab.trigger('click')
    await flushPromises()
    expect(useSidebarStore().tabOf('/projekte/demo')).toBe('worktrees')
    wrapper.findComponent({ name: 'WorktreeList' }).vm.$emit('open-worktree', null)
    expect(wrapper.emitted('open-worktree')).toEqual([[null]])
  })
})
