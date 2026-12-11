import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useSidebarStore } from '@src/renderer/src/stores/sidebar'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowDialogsStore } from '@src/renderer/src/stores/workflow-dialogs'
import { settingDefaults } from '@src/shared/settings'
import SidePanel from '@src/renderer/src/components/frame/SidePanel.vue'

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function panel() {
  const { wrapper } = mountWithApp(SidePanel, {
    props: { environmentName: 'demo', environmentPath: '/projekte/demo' },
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

const current = (wrapper: Awaited<ReturnType<typeof panel>>) =>
  wrapper.findAll('#sidebar-panel-sessions nav.views .view-row[aria-current="page"]').map((row) => row.text())

describe('SidePanel: Plus am Ende von „Alle Sessions“', () => {
  it('öffnet „Neue Session mit Optionen“ über dem Raster, nicht nur das Raster', async () => {
    const wrapper = await panel()
    const openDialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => {})
    const add = wrapper.get('#sidebar-panel-sessions nav.views .view-line .add-session')
    expect(add.attributes('aria-label')).toBe('Neue Session mit Optionen …')
    await add.trigger('click')
    await flushPromises()
    expect(openDialog).toHaveBeenCalledOnce()
  })
})

describe('SidePanel: Plus neben „Features“', () => {
  it('zeigt die Features mit „Neues Feature“; die Zeile darüber nennt die gezeigte Übersicht', async () => {
    const wrapper = await panel()
    expect(current(wrapper)).toEqual(['Alle Sessions'])
    const add = wrapper.get('#sidebar-panel-sessions nav.views .view-line .add-feature')
    expect(add.attributes('aria-label')).toBe('Neues Feature …')
    await add.trigger('click')
    await flushPromises()
    expect(useViewStore().workflowView).toBe('features')
    expect(useWorkflowDialogsStore().current?.kind).toBe('new-feature')
    expect(current(wrapper)).toEqual([expect.stringContaining('Feature Backlog')])
  })
})

describe('SidePanel: Reiter „Worktrees“ (worktree-management/09)', () => {
  it('ordnet die Reiter für Maus und Tastatur als Work, Dateien, Worktrees', async () => {
    const wrapper = await panel()
    const tabs = wrapper.findAll('[role="tab"]')
    expect(tabs.map((tab) => tab.text())).toEqual(['Work', 'Dateien', 'Worktrees'])
    expect(tabs.map((tab) => tab.attributes('id'))).toEqual([
      'sidebar-tab-sessions',
      'sidebar-tab-explorer',
      'sidebar-tab-worktrees'
    ])

    await tabs[0]!.trigger('keydown', { key: 'ArrowRight' })
    expect(tabs[1]!.attributes('aria-selected')).toBe('true')
    await tabs[1]!.trigger('keydown', { key: 'End' })
    expect(tabs[2]!.attributes('aria-selected')).toBe('true')
    await tabs[2]!.trigger('keydown', { key: 'Home' })
    expect(tabs[0]!.attributes('aria-selected')).toBe('true')
  })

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
    await flushPromises()
    // Die Seitenleiste führt es selbst aus (`use-sidebar-actions.ts`): die Ansicht des Hauptordners.
    expect(useViewStore().worktree).toEqual({ path: null })
  })
})
