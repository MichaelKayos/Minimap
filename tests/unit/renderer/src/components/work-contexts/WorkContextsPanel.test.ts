import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { contract } from '@src/shared/contract'
import { settingDefaults } from '@src/shared/settings'
import type { Language } from '@src/shared/i18n'
import type { WorkContextSummary } from '@src/shared/work-contexts/model'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { useViewStore } from '@src/renderer/src/stores/view'
import SidePanel from '@src/renderer/src/components/frame/SidePanel.vue'

const projectId = '0c1a5f2e-62d6-4f7b-9a26-0e0f7a6f5e11'
const a = '7d444840-9dc0-41e8-a0e4-6c3b2b4b6f11'
const b = '8e555951-9dc0-41e8-a0e4-6c3b2b4b6f22'
const summary = (id: string, title: string, updated: number): WorkContextSummary => ({
  id,
  projectId,
  title,
  revision: 1,
  created: 1,
  updated
})

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

/** Die Seitenleiste mit gewähltem Bereich Arbeitsstände und den Ständen `list`. */
async function panel(
  list: WorkContextSummary[] = [summary(a, 'Git-Leiste', 1), summary(b, 'Ribbon', 2)],
  language: Language = 'de'
) {
  const { wrapper, api } = mountWithApp(SidePanel, {
    attach: true,
    language,
    props: { environmentName: 'demo', environmentPath: '/projekte/demo' },
    api: {
      settings: {
        all: () => Promise.resolve({ ...settingDefaults(), sidebarTabs: { '/projekte/demo': 'workContexts' } })
      },
      newSession: { choices: () => Promise.resolve({ folder: '' }) },
      workContexts: { list: () => Promise.resolve({ value: list }) }
    },
    stubs: { FileExplorer: true, SidebarResizer: true }
  })
  mounted = wrapper
  useSettingsStore().follow()
  await flushPromises()
  return { wrapper, api }
}
type Wrapper = Awaited<ReturnType<typeof panel>>['wrapper']
const titles = (wrapper: Wrapper) => wrapper.findAll('#sidebar-panel-workContexts li .title').map((one) => one.text())

describe('Seitenleiste: Arbeitsstände des Projekts (M15, Ticket 53)', () => {
  it('zeigt die Region mit Kopfzeile und je Stand Name, Zustand als Wort, Verknüpfungen und letzte Änderung', async () => {
    const { wrapper, api } = await panel()
    expect(api.workContexts.list).toHaveBeenCalledOnce()
    const region = wrapper.get('#sidebar-panel-workContexts [role="region"]')
    expect(region.attributes('aria-labelledby')).toBe('sidebar-heading-name-workContexts')
    expect(wrapper.get('#sidebar-heading-name-workContexts').text()).toBe('Arbeitsstände')
    expect(titles(wrapper)).toEqual(['Ribbon', 'Git-Leiste'])
    const meta = wrapper.get('#sidebar-panel-workContexts li .meta').text()
    expect(meta).toMatch(/^Aktiv · Ohne Verknüpfung · Geändert .+/)
    expect(wrapper.get('#sidebar-panel-workContexts ul').attributes('aria-label')).toBe('Arbeitsstände des Projekts')
  })

  it('die Gruppe Worktrees gehört zur Kern-Erweiterung Worktrees: abgeschaltet fehlt sie (erweiterungen/08)', async () => {
    const { wrapper } = await panel()
    expect(wrapper.find('#sidebar-panel-worktrees').exists()).toBe(true)
    useSettingsStore().values = { ...useSettingsStore().values, pluginSwitches: { worktrees: 'off' } }
    await flushPromises()
    expect(wrapper.find('#sidebar-panel-worktrees').exists()).toBe(false)
    expect(titles(wrapper)).toEqual(['Ribbon', 'Git-Leiste'])
  })

  it('auf Englisch dieselbe Liste mit englischen Wörtern', async () => {
    const { wrapper } = await panel(undefined, 'en')
    expect(wrapper.get('#sidebar-heading-name-workContexts').text()).toBe('Work Contexts')
    expect(wrapper.get('#sidebar-panel-workContexts li .meta').text()).toMatch(/^Active · No links · Changed /)
  })

  it('Suche und Zustandsfilter; ohne Treffer „Keine passenden“, ohne Stand „Noch keine“', async () => {
    const { wrapper } = await panel()
    await wrapper.get('#sidebar-panel-workContexts input[type="search"]').setValue('rib')
    expect(titles(wrapper)).toEqual(['Ribbon'])
    await wrapper.get('#sidebar-panel-workContexts input[type="search"]').setValue('xyz')
    expect(titles(wrapper)).toEqual([])
    expect(wrapper.get('#sidebar-panel-workContexts .side-empty').text()).toBe('Keine passenden Arbeitsstände')
    await wrapper.get('#sidebar-panel-workContexts input[type="search"]').setValue('')
    const filter = wrapper.get('#sidebar-panel-workContexts select')
    expect(filter.attributes('aria-label')).toBe('Zustand')
    expect(filter.findAll('option').map((option) => option.text())).toEqual([
      'Alle Zustände',
      'Aktiv',
      'Pausiert',
      'Abgeschlossen'
    ])
    await filter.setValue('active')
    expect(titles(wrapper)).toEqual(['Ribbon', 'Git-Leiste'])
    mounted?.unmount()
    const empty = await panel([])
    expect(empty.wrapper.get('#sidebar-panel-workContexts .side-empty').text()).toBe('Noch keine Arbeitsstände')
  })

  it('Klick oder Enter öffnet den Stand im Editor; der offene trägt aria-current', async () => {
    const { wrapper } = await panel()
    const rows = wrapper.findAll('#sidebar-panel-workContexts li')
    await rows[1]!.trigger('click')
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'workContext', id: a })
    expect(wrapper.findAll('#sidebar-panel-workContexts li')[1]!.attributes('aria-current')).toBe('page')
    await rows[0]!.trigger('keydown', { key: 'Enter' })
    await flushPromises()
    expect(useViewStore().view).toEqual({ kind: 'workContext', id: b })
  })

  it('ein Tabstopp über der Liste; Pfeile wandern', async () => {
    const { wrapper } = await panel()
    const rows = wrapper.findAll<HTMLElement>('#sidebar-panel-workContexts li')
    expect(rows.map((row) => row.attributes('tabindex'))).toEqual(['0', '-1'])
    rows[0]!.element.focus()
    await rows[0]!.trigger('keydown', { key: 'ArrowDown' })
    expect(document.activeElement).toBe(rows[1]!.element)
  })

  it('der Fokus in den Bereich geht auf die Tab-Stelle der Liste, ohne Stand ins Suchfeld', async () => {
    const { wrapper } = await panel()
    await (wrapper.vm as unknown as { focusCurrent(): Promise<void> }).focusCurrent()
    expect(document.activeElement).toBe(wrapper.findAll('#sidebar-panel-workContexts li')[0]!.element)
    mounted?.unmount()
    const empty = await panel([])
    await (empty.wrapper.vm as unknown as { focusCurrent(): Promise<void> }).focusCurrent()
    expect(document.activeElement).toBe(empty.wrapper.get('#sidebar-panel-workContexts input[type="search"]').element)
  })

  it('das Plus öffnet den Dialog, legt mit Namen an und öffnet den neuen Stand; Schließen bricht ab', async () => {
    const { wrapper, api } = await panel([])
    const created = { ...summary(a, 'Neuer Stand', 5), entries: [], conflicts: [] }
    api.answer(contract.workContexts.create, () => ({ value: created }))
    const plus = wrapper.get('#sidebar-panel-workContexts .sidebar-heading button[aria-label="Arbeitsstand anlegen"]')
    await plus.trigger('click')
    const name = wrapper.get('#sidebar-panel-workContexts dialog form input')
    expect(name.element.closest('label')?.textContent).toContain('Name des Arbeitsstands')
    expect(wrapper.get('#sidebar-panel-workContexts dialog h1').text()).toBe('Arbeitsstand anlegen')
    await wrapper.get('#sidebar-panel-workContexts dialog .close').trigger('click')
    expect(wrapper.find('#sidebar-panel-workContexts form').exists()).toBe(false)
    await plus.trigger('click')
    await wrapper.get('#sidebar-panel-workContexts form input').setValue('  Neuer Stand ')
    await wrapper.get('#sidebar-panel-workContexts form').trigger('submit')
    await flushPromises()
    expect(api.workContexts.create).toHaveBeenCalledWith(expect.objectContaining({ title: 'Neuer Stand', entries: [] }))
    expect(useViewStore().view).toEqual({ kind: 'workContext', id: a })
    expect(titles(wrapper)).toEqual(['Neuer Stand'])
  })

  it('scheitert das Anlegen, bleibt der Name, und der Grund steht als Wort darunter', async () => {
    const { wrapper, api } = await panel([])
    api.answer(contract.workContexts.create, () => ({ reason: 'busy' }))
    await wrapper
      .get('#sidebar-panel-workContexts .sidebar-heading button[aria-label="Arbeitsstand anlegen"]')
      .trigger('click')
    await wrapper.get('#sidebar-panel-workContexts form input').setValue('Stand')
    await wrapper.get('#sidebar-panel-workContexts form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('#sidebar-panel-workContexts form .failed').text()).toBe('Gerade belegt')
    expect((wrapper.get('#sidebar-panel-workContexts form input').element as HTMLInputElement).value).toBe('Stand')
    expect(vi.mocked(api.workContexts.create)).toHaveBeenCalledOnce()
  })
})
