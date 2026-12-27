/**
 * Probe „Entfernen“ für Ribbon-Bereich, Liste und Zähler im Rahmen (erweiterungen/18): Die Probe-Erweiterung steht
 * hier in der Liste, ihr Renderer-Teil bringt eine Liste der Seitenleiste und einen Zähler. Seitenleiste, Ribbon
 * und Titelzeile zeigen sie über die Behälter (`slotsOf`, Store `plugin-slots`); keine Datei des Kerns nennt sie.
 *
 * `setup-dom.ts` hat die Liste schon geladen; darum frische Module mit der Probe (`vi.doMock`, `resetModules`).
 */
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { RibbonArea } from '@src/shared/ribbon-areas'
import { settingDefaults } from '@src/shared/settings'

async function withProbe() {
  vi.resetModules()
  vi.doMock('@src/shared/plugins', async () => (await import('@tests/support/ribbon-probe')).withRibbonProbe())
  vi.doMock('@src/shared/plugins/messages', async () => (await import('@tests/support/ribbon-probe')).withProbeTexts())
  const { ribbonProbeRenderer } = await import('@tests/support/ribbon-probe-renderer')
  const { slotsByPlugin } = await import('@src/renderer/src/plugins/define')
  return {
    slots: slotsByPlugin([ribbonProbeRenderer]),
    mountWithApp: (await import('@tests/unit/mount')).mountWithApp,
    useSettingsStore: (await import('@src/renderer/src/stores/settings')).useSettingsStore,
    useViewStore: (await import('@src/renderer/src/stores/view')).useViewStore,
    usePluginSlotsStore: (await import('@src/renderer/src/stores/plugin-slots')).usePluginSlotsStore,
    SidePanel: (await import('@src/renderer/src/components/frame/SidePanel.vue')).default,
    AppRibbon: (await import('@src/renderer/src/components/frame/AppRibbon.vue')).default,
    TitleAttention: (await import('@src/renderer/src/components/frame/TitleAttention.vue')).default
  }
}

let probe: Awaited<ReturnType<typeof withProbe>>
beforeEach(async () => {
  probe = await withProbe()
})

const folder = '/projekte/demo'
const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  document.body.replaceChildren()
  vi.doUnmock('@src/shared/plugins')
  vi.doUnmock('@src/shared/plugins/messages')
})

const api = {
  settings: { all: () => Promise.resolve({ ...settingDefaults(), sidebarTabs: { [folder]: 'probe' as RibbonArea } }) }
}

describe('Ribbon-Bereich einer Erweiterung im Rahmen (erweiterungen/18)', () => {
  it('Seitenleiste: ihre Liste unter der Kopfzeile mit ihrem Namen; der Name führt zu ihrer Seite, der Fokus in die Liste', async () => {
    const { wrapper } = probe.mountWithApp(probe.SidePanel, {
      props: { environmentName: 'demo', environmentPath: folder },
      attach: true,
      api: { ...api, newSession: { choices: () => Promise.resolve({ folder: '' }) } },
      stubs: { FileExplorer: true, SidebarResizer: true }
    })
    mounted.push(wrapper as VueWrapper)
    probe.usePluginSlotsStore().parts = probe.slots
    probe.useSettingsStore().follow()
    await flushPromises()
    const panel = wrapper.get('#sidebar-panel-probe')
    expect(panel.isVisible()).toBe(true)
    expect(panel.attributes('aria-labelledby')).toBe('sidebar-heading-name-probe')
    expect(panel.get('#sidebar-heading-name-probe').text()).toBe('Probe')
    expect(panel.get('#probe-list').text()).toBe('Probe-Eintrag')
    // Ein Bereich des Kerns bleibt verborgen (die Inbox ist seit erweiterungen/08 keiner mehr, hier fehlt sie).
    expect(wrapper.get('#sidebar-panel-workflows').isVisible()).toBe(false)

    await panel.get('.heading-link').trigger('click')
    await flushPromises()
    expect(probe.useViewStore().page).toBe('probe-page')

    await (wrapper.vm as unknown as { focusCurrent(): Promise<void> }).focusCurrent()
    expect(document.activeElement?.id).toBe('probe-list')
  })

  it('Kopfzeile: das „+“ aus `add` öffnet das Menü ihrer Liste (erweiterungen/30)', async () => {
    const { wrapper } = probe.mountWithApp(probe.SidePanel, {
      props: { environmentName: 'demo', environmentPath: folder },
      attach: true,
      api: { ...api, newSession: { choices: () => Promise.resolve({ folder: '' }) } },
      stubs: { FileExplorer: true, SidebarResizer: true }
    })
    mounted.push(wrapper as VueWrapper)
    probe.usePluginSlotsStore().parts = probe.slots
    probe.useSettingsStore().follow()
    await flushPromises()
    const panel = wrapper.get('#sidebar-panel-probe')
    const plus = panel.get('button[aria-label="Probe hinzufügen"]')
    expect(plus.attributes('aria-haspopup')).toBe('menu')
    expect(plus.attributes('aria-expanded')).toBe('false')
    expect(panel.find('#probe-add-menu').exists()).toBe(false)
    await plus.trigger('click')
    await flushPromises()
    expect(panel.get('#probe-add-menu').text()).toBe('Neu')
    expect(plus.attributes('aria-expanded')).toBe('true')
    expect(plus.attributes('aria-controls')).toBe('probe-add-menu')
  })

  it('Ribbon und Titelzeile: ihr Zähler steht am Knopf und zählt in der Summe', async () => {
    const choose = vi.fn().mockResolvedValue(undefined)
    const { wrapper, pinia } = probe.mountWithApp(probe.AppRibbon, {
      props: { environmentPath: folder, choose },
      api
    })
    const title = probe.mountWithApp(probe.TitleAttention, { pinia, api }).wrapper
    mounted.push(wrapper as VueWrapper, title as VueWrapper)
    probe.usePluginSlotsStore().parts = probe.slots
    probe.useSettingsStore().follow()
    await flushPromises()
    const button = wrapper.get('#ribbon-probe')
    expect(button.attributes('aria-label')).toContain('Probe')
    expect(button.text()).toContain('2')
    expect(title.text()).toContain('2')
    await button.trigger('click')
    expect(choose).toHaveBeenCalledWith('probe')
  })
})
