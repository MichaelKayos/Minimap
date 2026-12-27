/** Die Seitenleiste mit gemerktem Bereich für die Tests der Kopfzeile, auch der Kern-Erweiterungen (app-rahmen/66). */
import { flushPromises } from '@vue/test-utils'
import { afterEach } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { settingDefaults } from '@src/shared/settings'
import type { HeadingArea } from '@src/renderer/src/frame/sidebar-heading'
import SidePanel from '@src/renderer/src/components/frame/SidePanel.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** Der Abschnitt `sessions` steht im Workspace: Dann ist Workspace gewählt. */
export async function panel(area: HeadingArea, language: 'de' | 'en' = 'de') {
  const stored = area === 'sessions' ? 'workspace' : area
  const { wrapper } = mountWithApp(SidePanel, {
    props: { environmentName: 'demo', environmentPath: '/projekte/demo' },
    language,
    attach: true,
    api: {
      settings: { all: () => Promise.resolve({ ...settingDefaults(), sidebarTabs: { '/projekte/demo': stored } }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    },
    stubs: { FileExplorer: true, SidebarResizer: true }
  })
  mounted = wrapper
  useSettingsStore().follow()
  await flushPromises()
  return wrapper
}

export type Panel = Awaited<ReturnType<typeof panel>>
export const region = (wrapper: Panel, area: HeadingArea) => wrapper.get(`#sidebar-panel-${area}`)
export const heading = (wrapper: Panel, area: HeadingArea) => region(wrapper, area).get('.sidebar-heading')
export const actionNames = (wrapper: Panel, area: HeadingArea) =>
  heading(wrapper, area)
    .findAll('button.icon-button.square')
    .map((button) => button.attributes('aria-label'))
