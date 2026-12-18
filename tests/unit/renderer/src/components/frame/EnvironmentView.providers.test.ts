import { flushPromises } from '@vue/test-utils'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useViewStore } from '@src/renderer/src/stores/view'
import { viewFor } from './EnvironmentView.testutil'

// Das Board lädt die Umgebung erst beim Öffnen nach (defineAsyncComponent); ein Stub nach Namen greift dort nicht.
vi.mock('@src/renderer/src/components/workflow/WorkflowView.vue', () => ({
  default: { render: () => null }
}))

let mounted: { unmount(): void } | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})
const view = viewFor((wrapper) => (mounted = wrapper))

type Wrapper = Awaited<ReturnType<typeof view>>['wrapper']
async function click(wrapper: Wrapper, selector: string): Promise<void> {
  await wrapper.get(selector).trigger('click')
  await flushPromises()
}
const heading = (wrapper: Wrapper) => wrapper.get('#settings-providers-heading').element

describe('EnvironmentView: Wege zur Gruppe Anbieter (app-rahmen/76, Entscheidung 19)', () => {
  it('das Zahnrad über dem Raster öffnet die Seite Einstellungen mit Fokus auf „Anbieter“, ohne Dialog', async () => {
    const { wrapper } = await view()
    const gear = wrapper.get('button.preferences')
    expect(gear.attributes('aria-haspopup')).toBeUndefined()
    await click(wrapper, 'button.preferences')
    expect(useViewStore().page).toBe('settings')
    expect(document.activeElement).toBe(heading(wrapper))
    expect(heading(wrapper).textContent).toBe('Anbieter')
    expect(wrapper.find('dialog').exists()).toBe(false)
  })

  it('„Anbieter“ in der Liste des Schnellstarts schließt die Liste und springt zur Gruppe', async () => {
    const { wrapper } = await view()
    await click(wrapper, 'button.quick-arrow')
    const manage = wrapper.findAll('.quick-targets .list button').at(-1)!
    expect(manage.text()).toBe('Anbieter')
    await manage.trigger('click')
    await flushPromises()
    expect(wrapper.find('.quick-targets').exists()).toBe(false)
    expect(useViewStore().page).toBe('settings')
    expect(document.activeElement).toBe(heading(wrapper))
  })

  it('verlässt man die Seite, fällt ein ungespeicherter Entwurf ohne Rückfrage weg', async () => {
    const { wrapper, api } = await view()
    await click(wrapper, 'button.preferences')
    const remember = () => wrapper.get<HTMLInputElement>('#settings-providers input[type=checkbox]')
    await remember().setValue(true)
    await useViewStore().navigate([{ type: 'grid' }])
    await flushPromises()
    expect(wrapper.find('#settings-providers').exists()).toBe(false)
    expect(wrapper.find('dialog').exists()).toBe(false)
    expect(api.providers.savePreferences).not.toHaveBeenCalled()
    await click(wrapper, 'button.preferences')
    expect(useSettingsPageStore().visible).toBe('providers')
    expect(remember().element.checked).toBe(false)
  })
})
