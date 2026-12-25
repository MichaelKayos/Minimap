/**
 * Probe „Entfernen“ für den Behälter `pageAside` (erweiterungen/30): Die Probe-Erweiterung bringt zu ihrer Seite eine
 * rechte Seitenleiste mit. Zeigt der Hauptbereich die Seite, steht sie statt der Vorgabe des Rahmens; geht die
 * Erweiterung aus, kommt die Vorgabe ohne Neustart zurück. Keine Datei des Kerns nennt die Probe.
 *
 * `setup-dom.ts` hat die Liste schon geladen; darum frische Module mit der Probe (`vi.doMock`, `resetModules`).
 */
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { SimplePage } from '@src/renderer/src/frame/pages'

/** Die Seite der Probe: Die Liste unter `vi.doMock` kennt sie, der Typ der Seiten des Kerns nicht. */
const probePage = 'probe-page' as SimplePage

async function withProbe() {
  vi.resetModules()
  vi.doMock('@src/shared/plugins', async () => (await import('@tests/support/ribbon-probe')).withRibbonProbe())
  vi.doMock('@src/shared/plugins/messages', async () => (await import('@tests/support/ribbon-probe')).withProbeTexts())
  const { ribbonProbeRenderer } = await import('@tests/support/ribbon-probe-renderer')
  const { slotsByPlugin } = await import('@src/renderer/src/plugins/define')
  return {
    slots: slotsByPlugin([ribbonProbeRenderer]),
    mountWithApp: (await import('@tests/unit/mount')).mountWithApp,
    useViewStore: (await import('@src/renderer/src/stores/view')).useViewStore,
    usePluginSlotsStore: (await import('@src/renderer/src/stores/plugin-slots')).usePluginSlotsStore,
    usePluginStates: (await import('@src/renderer/src/composables/use-plugin-states')).usePluginStates,
    RightSidebarContent: (await import('@src/renderer/src/components/frame/RightSidebarContent.vue')).default
  }
}

let probe: Awaited<ReturnType<typeof withProbe>>
beforeEach(async () => {
  probe = await withProbe()
})

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.doUnmock('@src/shared/plugins')
  vi.doUnmock('@src/shared/plugins/messages')
})

describe('Rechte Seitenleiste einer Seite einer Erweiterung (`pageAside`, erweiterungen/30)', () => {
  it('steht zur Seite der Probe statt der Vorgabe und geht mit der Erweiterung, ohne Neustart', async () => {
    const { wrapper } = probe.mountWithApp(probe.RightSidebarContent, { props: { sessions: [] } })
    mounted.push(wrapper as VueWrapper)
    probe.usePluginSlotsStore().parts = probe.slots
    await flushPromises()
    // Auf einer Seite des Kerns: die Vorgabe des Rahmens.
    expect(wrapper.find('#probe-aside').exists()).toBe(false)

    await probe.useViewStore().navigate({ type: 'page', kind: probePage })
    await flushPromises()
    expect(wrapper.get('#probe-aside').text()).toBe('Probe-Seitenleiste')

    probe.usePluginStates().setEnabled('probe', false)
    await flushPromises()
    expect(wrapper.find('#probe-aside').exists()).toBe(false)
    probe.usePluginStates().setEnabled('probe', true)
    await flushPromises()
    expect(wrapper.find('#probe-aside').exists()).toBe(true)

    await probe.useViewStore().navigate({ type: 'page', kind: 'archive' })
    await flushPromises()
    expect(wrapper.find('#probe-aside').exists()).toBe(false)
  })
})
