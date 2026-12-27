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
  // Der Abschnitt lädt erst beim Zeigen (`SettingsSection.vue`).
  await vi.dynamicImportSettled()
  await flushPromises()
}
const heading = (wrapper: Wrapper) => wrapper.get('.settings-page h1').element
const providers = '.settings-page[data-section="providers"]'

describe('EnvironmentView: Wege zu Anbieter › Vorgaben (app-rahmen/76, Entscheidung 19; app-rahmen/84)', () => {
  it('das Zahnrad über dem Raster öffnet die Seite Einstellungen mit Fokus auf „Anbieter / Vorgaben“, ohne Dialog', async () => {
    const { wrapper } = await view()
    const gear = wrapper.get('button.preferences')
    expect(gear.attributes('aria-haspopup')).toBeUndefined()
    await click(wrapper, 'button.preferences')
    expect(useViewStore().page).toBe('settings')
    expect(document.activeElement).toBe(heading(wrapper))
    expect(heading(wrapper).textContent?.trim()).toBe('Anbieter / Vorgaben')
    expect(wrapper.find('dialog').exists()).toBe(false)
  })

  it('„Anbieter“ in der Liste des Schnellstarts schließt die Liste und zeigt den Abschnitt', async () => {
    const { wrapper } = await view()
    await click(wrapper, 'button.quick-arrow')
    const manage = wrapper.findAll('.quick-targets .list button').at(-1)!
    expect(manage.text()).toBe('Anbieter')
    await manage.trigger('click')
    await flushPromises()
    await vi.dynamicImportSettled()
    await flushPromises()
    expect(wrapper.find('.quick-targets').exists()).toBe(false)
    expect(useViewStore().page).toBe('settings')
    expect(document.activeElement).toBe(heading(wrapper))
  })

  it('verlässt man die Seite, schreibt eine wartende Änderung sofort, ohne Rückfrage (app-rahmen/86)', async () => {
    const { wrapper, api } = await view()
    await click(wrapper, 'button.preferences')
    const remember = () => wrapper.get<HTMLInputElement>(`${providers} [data-setting="remember"] input`)
    await remember().setValue(true)
    await useViewStore().navigate([{ type: 'grid' }])
    await flushPromises()
    expect(wrapper.find(providers).exists()).toBe(false)
    expect(wrapper.find('dialog').exists()).toBe(false)
    expect(api.providers.savePreferences).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ remember: true }))
    await click(wrapper, 'button.preferences')
    expect(useSettingsPageStore().section).toBe('providers')
  })
})
