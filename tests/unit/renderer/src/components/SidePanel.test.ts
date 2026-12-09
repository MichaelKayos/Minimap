import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '../../../mount'
import { useNewSessionStore } from '../../../../../src/renderer/src/stores/new-session'
import { useSidebarStore } from '../../../../../src/renderer/src/stores/sidebar'
import SidePanel from '../../../../../src/renderer/src/components/SidePanel.vue'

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
  it('öffnet den Dialog „Neue Session“ mit Optionen, ohne ins Raster zu wechseln', async () => {
    const wrapper = await panel()
    const openDialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => {})
    const add = wrapper.get('#sidebar-panel-sessions nav.views .view-line .add-session')
    expect(add.attributes('aria-label')).toBe('Neue Session mit Optionen …')
    await add.trigger('click')
    expect(openDialog).toHaveBeenCalledOnce()
    expect(openDialog).toHaveBeenCalledWith()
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
