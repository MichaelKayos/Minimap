/**
 * Die Assistenten im Bereich „Studio“ (erweiterungen/31, Kriterium 2): Ihre Reiter kommen über `design-studio.tabs`.
 * Abgeschaltet fehlen Einstieg und Reiter ohne Neustart, und ein offener schließt; wieder an stehen sie da. Ist das
 * Studio aus, laufen die Assistenten nicht („braucht Design-Studio“).
 */
import { flushPromises } from '@vue/test-utils'
import { afterEach, beforeAll, describe, expect, it, vi } from 'vitest'
import StudioPanel from '@src/renderer/src/components/studio/StudioPanel.vue'
import { usePluginStates } from '@src/renderer/src/composables/use-plugin-states'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useResearchPoolStore } from '@src/renderer/src/stores/studio-assistants/research-pool'
import { contract } from '@src/shared/contract'
import { mountWithApp } from '@tests/unit/mount'
import { preloadStudioTabs } from '@tests/support/studio-tabs'

beforeAll(preloadStudioTabs)

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

async function panel() {
  const { wrapper, api } = mountWithApp(StudioPanel, { attach: true })
  mounted = wrapper
  useEnvironmentStore().environment = { path: '/A', name: 'A' }
  api.answer(contract.researchPool.list, () => ({ notes: [] }))
  api.answer(contract.personas.list, () => ({ items: [], problems: [] }))
  await flushPromises()
  return wrapper
}

const entries = ['[data-ideate-studio]', '[data-idea-open]', '[data-research-open]']

describe('Assistenten im Studio (erweiterungen/31)', () => {
  it('Einstieg und Reiter kommen und gehen mit dem Schalter, ohne Neustart; ein offener schließt', async () => {
    const wrapper = await panel()
    for (const entry of entries) expect(wrapper.find(entry).exists(), entry).toBe(true)

    await wrapper.get('[data-research-open]').trigger('click')
    await flushPromises()
    await vi.waitFor(() => wrapper.get('[data-research-back]'))
    usePluginStates().setEnabled('studio-assistants', false)
    await flushPromises()
    expect(useResearchPoolStore().visible).toBe(false)
    expect(wrapper.find('[data-research-back]').exists()).toBe(false)
    for (const entry of entries) expect(wrapper.find(entry).exists(), entry).toBe(false)
    expect(wrapper.find('.scroller').exists()).toBe(true)

    usePluginStates().setEnabled('studio-assistants', true)
    await flushPromises()
    for (const entry of entries) expect(wrapper.find(entry).exists(), entry).toBe(true)
  })

  it('ohne Studio laufen die Assistenten nicht', async () => {
    await panel()
    const states = usePluginStates()
    expect(states.running.value.has('studio-assistants')).toBe(true)
    states.setEnabled('design-studio', false)
    expect(states.running.value.has('studio-assistants')).toBe(false)
    states.setEnabled('design-studio', true)
    expect(states.running.value.has('studio-assistants')).toBe(true)
  })
})
