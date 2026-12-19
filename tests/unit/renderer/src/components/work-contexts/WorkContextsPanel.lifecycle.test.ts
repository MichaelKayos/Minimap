import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { settingDefaults } from '@src/shared/settings'
import type { WorkContextAccess, WorkContextSummary } from '@src/shared/work-contexts/model'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import SidePanel from '@src/renderer/src/components/frame/SidePanel.vue'

const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const other = '1c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e12'
const summary = (id: string, title: string, state: WorkContextSummary['state']): WorkContextSummary => ({
  id,
  projectId,
  title,
  revision: 1,
  created: 1,
  updated: 1,
  state,
  links: 2
})
const open = summary('7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11', 'Git-Leiste', 'paused')
const done = summary('8e555951-9dc0-41e8-a0e4-6c3b2b4b6f22', 'Ribbon', 'archived')
const old = summary('9e555951-9dc0-41e8-a0e4-6c3b2b4b6f33', 'Alte Suche', 'archived')

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function panel(list: () => Promise<WorkContextAccess<WorkContextSummary[]>>) {
  const { wrapper, api } = mountWithApp(SidePanel, {
    attach: true,
    props: { environmentName: 'demo', environmentPath: '/projekte/demo' },
    api: {
      settings: {
        all: () => Promise.resolve({ ...settingDefaults(), sidebarTabs: { '/projekte/demo': 'workContexts' } })
      },
      newSession: { choices: () => Promise.resolve({ folder: '' }) },
      workContexts: {
        list,
        archive: () => Promise.resolve({ value: [done, old] }),
        relinkChoices: () =>
          Promise.resolve({
            value: {
              cause: 'moved' as const,
              projects: [
                { projectId, path: '/alt/demo', contexts: 2, suggested: true },
                { projectId: other, path: '/andere', contexts: 0, suggested: false }
              ]
            }
          }),
        relink: () => Promise.resolve({ value: true as const })
      }
    },
    stubs: { FileExplorer: true, SidebarResizer: true }
  })
  mounted = wrapper
  useSettingsStore().follow()
  await flushPromises()
  return { wrapper, api }
}
type Wrapper = Awaited<ReturnType<typeof panel>>['wrapper']
const rows = (wrapper: Wrapper) => wrapper.findAll('#sidebar-panel-workContexts li').map((one) => one.text())
const button = (wrapper: Wrapper, text: string) => {
  const found = wrapper.findAll('#sidebar-panel-workContexts button').find((one) => one.text() === text)
  if (!found) throw new Error(text)
  return found
}

describe('Seitenleiste: Zustand, Archiv und Zuordnung (M15, Ticket 57)', () => {
  it('zeigt den Zustand als Wort, das Archiv nur getrennt und dort durchsuchbar', async () => {
    const { wrapper, api } = await panel(() => Promise.resolve({ value: [open] }))
    expect(rows(wrapper)).toHaveLength(1)
    expect(rows(wrapper)[0]).toContain('Pausiert · 2 Verknüpfungen')
    expect(api.workContexts.archive).not.toHaveBeenCalled()
    await button(wrapper, 'Archiv').trigger('click')
    await flushPromises()
    expect(button(wrapper, 'Archiv').attributes('aria-pressed')).toBe('true')
    expect(wrapper.findAll('#sidebar-panel-workContexts li .title').map((one) => one.text())).toEqual([
      'Ribbon',
      'Alte Suche'
    ])
    expect(wrapper.text()).toContain('Archiviert')
    await wrapper.get('#sidebar-panel-workContexts input[type="search"]').setValue('such')
    expect(wrapper.findAll('#sidebar-panel-workContexts li .title').map((one) => one.text())).toEqual(['Alte Suche'])
    await button(wrapper, 'Archiv').trigger('click')
    await wrapper.get('#sidebar-panel-workContexts input[type="search"]').setValue('')
    expect(wrapper.findAll('#sidebar-panel-workContexts li .title').map((one) => one.text())).toEqual(['Git-Leiste'])
  })

  it('bietet bei unklarem Ordner das Zuordnen an und bindet erst nach ausdrücklicher Wahl', async () => {
    let unclear = true
    const { wrapper, api } = await panel(() =>
      Promise.resolve(unclear ? { reason: 'relink' as const, cause: 'moved' as const } : { value: [open] })
    )
    expect(wrapper.text()).toContain('Ordner neu zuordnen · Verschoben')
    expect(api.workContexts.relink).not.toHaveBeenCalled()
    await button(wrapper, 'Zuordnen').trigger('click')
    await flushPromises()
    const labels = wrapper.findAll('#sidebar-panel-workContexts .choice').map((one) => one.text())
    expect(labels).toEqual(['/alt/demo · 2 Stände · Bisher', '/andere · 0 Stände', 'Neues Projekt'])
    await wrapper.findAll('#sidebar-panel-workContexts .choice input')[1]!.setValue(true)
    unclear = false
    await button(wrapper, 'Zuordnen').trigger('click')
    await flushPromises()
    expect(api.workContexts.relink).toHaveBeenCalledWith({ target: { kind: 'project', projectId: other } })
    expect(wrapper.text()).not.toContain('Verschoben')
    expect(wrapper.findAll('#sidebar-panel-workContexts li .title').map((one) => one.text())).toEqual(['Git-Leiste'])
  })
})
