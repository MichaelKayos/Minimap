/**
 * Reiter des Studios von anderen Erweiterungen (`design-studio.tabs`, erweiterungen/36, Kriterium 7): Eine Kern-Probe
 * und eine Nutzer-Probe (Manifest `mit-studio-reiter.json`) bieten je einen Reiter an. Ihr Einstieg steht im Bereich
 * „Studio“, kommt und geht mit ihr, ohne Neustart; ein offener Reiter mit Seitenleiste schließt, wenn sein Anbieter
 * ausgeht. Keine Datei des Kerns nennt die Proben.
 *
 * `setup-dom.ts` hat die Liste schon geladen; darum frische Module mit der Kern-Probe (`vi.doMock`, `resetModules`).
 */
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import mitStudioReiter from '@fixtures/erweiterungen/manifeste/gueltig/mit-studio-reiter.json'
import { userProbe } from '@tests/support/user-probe'

const entry = (who: string) => defineComponent({ render: () => h('button', { 'data-probe-tab': who }, who) })
const panel = defineComponent({ render: () => h('div', { 'data-probe-panel': '' }, 'Probe-Reiter') })
const loadPanel = () => Promise.resolve({ default: panel })

/** Ein Anbieter mit einem Reiter `probe`; `withPanel` gibt ihm eine Seitenleiste, die offen beginnt. */
function provider(who: string, withPanel = false) {
  const open = ref(withPanel)
  const close = vi.fn(() => {
    open.value = false
    return { value: undefined }
  })
  return {
    close,
    impl: {
      tabs: () => ({ value: [{ id: 'probe', entry: entry(who), ...(withPanel && { panel: { load: loadPanel } }) }] }),
      open: () => ({ value: open.value }),
      close
    }
  }
}

async function withProbes() {
  vi.resetModules()
  vi.doMock('@src/shared/plugins', async (importOriginal) => {
    const actual = await importOriginal<typeof import('@src/shared/plugins')>()
    const { definePlugin } = await import('@src/shared/plugins/define')
    const probe = definePlugin({
      id: 'tab-probe',
      contract: {},
      messages: { de: {}, en: {} },
      settings: {},
      menuCommands: {},
      pages: {},
      capabilities: ['design-studio.tabs']
    })
    return { ...actual, corePlugins: [...actual.corePlugins, probe] }
  })
  return {
    mergeSlots: (await import('@src/renderer/src/frame/plugin-slots')).mergeSlots,
    mountWithApp: (await import('@tests/unit/mount')).mountWithApp,
    usePluginSlotsStore: (await import('@src/renderer/src/stores/plugin-slots')).usePluginSlotsStore,
    usePluginRegisterStore: (await import('@src/renderer/src/stores/plugin-register')).usePluginRegisterStore,
    usePluginStates: (await import('@src/renderer/src/composables/use-plugin-states')).usePluginStates,
    StudioPanel: (await import('@src/renderer/src/components/studio/StudioPanel.vue')).default
  }
}

let probes: Awaited<ReturnType<typeof withProbes>>
beforeEach(async () => {
  probes = await withProbes()
})

const mounted: VueWrapper[] = []
afterEach(() => {
  mounted.splice(0).forEach((wrapper) => wrapper.unmount())
  vi.doUnmock('@src/shared/plugins')
})

/** Hängt das Panel ein und meldet die beiden Proben an: die Kern-Probe als Teil, die Nutzer-Probe aus dem Manifest. */
async function mountWith(core: ReturnType<typeof provider>, user: ReturnType<typeof provider>) {
  const { wrapper } = probes.mountWithApp(probes.StudioPanel, { attach: true })
  mounted.push(wrapper as VueWrapper)
  const slots = probes.usePluginSlotsStore()
  const part = (id: string, impl: object) => ({
    id,
    slots: probes.mergeSlots([]),
    capabilities: { 'design-studio.tabs': impl }
  })
  slots.parts = [...slots.parts, part('tab-probe', core.impl)]
  probes.usePluginRegisterStore().connectUsers(() => [userProbe(mitStudioReiter)])
  slots.userParts = [part('studio-reiter', user.impl)]
  await flushPromises()
  return wrapper
}

const shown = (wrapper: VueWrapper) => wrapper.findAll('[data-probe-tab]').map((button) => button.text())

describe('Reiter des Studios über design-studio.tabs (erweiterungen/36)', () => {
  it('Kern- und Nutzer-Probe tragen je einen Einstieg bei, der mit ihr kommt und geht, ohne Neustart', async () => {
    const wrapper = await mountWith(provider('kern'), provider('nutzer'))
    // Die Reiter der Assistenten (Kern-Erweiterung vor den Proben, erweiterungen/31) stehen vorn; ihr Einstieg lädt
    // erst beim Zeigen.
    await vi.waitFor(() => wrapper.get('[data-ideate-studio]'))
    expect(wrapper.find('[data-ideate-studio]').exists()).toBe(true)
    expect(shown(wrapper)).toEqual(['kern', 'nutzer'])

    probes.usePluginStates().setEnabled('tab-probe', false)
    await flushPromises()
    expect(shown(wrapper)).toEqual(['nutzer'])
    probes.usePluginStates().setEnabled('studio-reiter', false)
    await flushPromises()
    expect(shown(wrapper)).toEqual([])

    probes.usePluginStates().setEnabled('tab-probe', true)
    probes.usePluginStates().setEnabled('studio-reiter', true)
    await flushPromises()
    expect(shown(wrapper)).toEqual(['kern', 'nutzer'])
  })

  it('ein offener Reiter nimmt den Bereich ein und schließt, wenn sein Anbieter ausgeht', async () => {
    const core = provider('kern', true)
    const wrapper = await mountWith(core, provider('nutzer'))
    await vi.waitFor(() => expect(wrapper.find('[data-probe-panel]').exists()).toBe(true))
    expect(shown(wrapper)).toEqual([])

    probes.usePluginStates().setEnabled('tab-probe', false)
    await flushPromises()
    expect(core.close).toHaveBeenCalledWith('probe')
    expect(wrapper.find('[data-probe-panel]').exists()).toBe(false)
    expect(shown(wrapper)).toEqual(['nutzer'])
  })
})
