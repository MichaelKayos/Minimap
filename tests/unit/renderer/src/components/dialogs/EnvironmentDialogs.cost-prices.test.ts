/** „Preise konfigurieren“ (kosten/08) geht über `dialogs.show({ kind: 'cost-prices', model })` auf und schließt sich selbst. */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import EnvironmentDialogs from '@src/renderer/src/components/dialogs/EnvironmentDialogs.vue'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'

describe('Dialog „Preise konfigurieren“ im Fenster', () => {
  it('öffnet mit dem Modell und schließt über Abbrechen', async () => {
    const pinia = createPinia()
    setActivePinia(pinia)
    const { wrapper } = mountWithApp(EnvironmentDialogs, { pinia, attach: true })
    const dialogs = useDialogsStore()
    dialogs.show({ kind: 'cost-prices', model: 'claude-neu-1' })
    // Die Komponente lädt erst beim ersten Öffnen.
    await vi.waitFor(() => expect(wrapper.find('tr.highlighted').exists()).toBe(true))
    await flushPromises()
    expect(wrapper.get('.cost-prices-dialog h1').text()).toBe('Preise konfigurieren')
    expect(wrapper.get('tr.highlighted').attributes('data-model')).toBe('claude-neu-1')
    await wrapper.get('.cost-prices-dialog .actions button.quiet').trigger('click')
    expect(dialogs.open).toBeUndefined()
    wrapper.unmount()
  })
})
