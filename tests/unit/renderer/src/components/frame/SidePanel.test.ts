import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { settingDefaults } from '@src/shared/settings'
import SidePanel from '@src/renderer/src/components/frame/SidePanel.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function panel() {
  const { wrapper } = mountWithApp(SidePanel, {
    props: { environmentName: 'demo', environmentPath: '/projekte/demo', narrow: false, place: 'grid' },
    api: {
      settings: { all: () => Promise.resolve({ ...settingDefaults(), sidebarTabs: { '/projekte/demo': 'sessions' } }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    },
    stubs: { FileExplorer: true, SidebarResizer: true }
  })
  mounted = wrapper
  // Den Einstellungen folgt die App für das ganze Fenster (technik/179).
  useSettingsStore().follow()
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
