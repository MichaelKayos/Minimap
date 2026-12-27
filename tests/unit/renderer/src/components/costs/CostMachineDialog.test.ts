/**
 * „Bezeichnung ändern“ (kosten/09): das Feld mit der Bezeichnung, Speichern schickt sie und schließt, ein Grund
 * des Hauptprozesses steht als Meldung im Dialog, eine leere Bezeichnung lässt sich nicht speichern.
 */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { describe, expect, it } from 'vitest'
import { costs } from '@src/shared/contract/costs'
import CostMachineDialog from '@src/renderer/src/components/costs/CostMachineDialog.vue'
import { useCostsStore } from '@src/renderer/src/stores/costs'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'

async function mountDialog(language: 'de' | 'en' = 'de') {
  const api = createFakeApi()
  const pinia = createPinia()
  setActivePinia(pinia)
  useCostsStore().machineLabel = 'Luis-MacBook'
  const { wrapper } = mountWithApp(CostMachineDialog, { attach: true, api, language, pinia })
  await flushPromises()
  const field = () => wrapper.get<HTMLInputElement>('[data-cost-machine-field]')
  const save = () => wrapper.get('button[type="submit"]')
  return { api, wrapper, field, save, closed: () => wrapper.emitted('close') ?? [] }
}

describe('CostMachineDialog', () => {
  it('zeigt die Bezeichnung im Feld und speichert die neue', async () => {
    const { api, wrapper, field, save, closed } = await mountDialog()
    expect(wrapper.get('h1').text()).toBe('Bezeichnung für das Team')
    expect(field().element.value).toBe('Luis-MacBook')
    await field().setValue('Büro')
    await save().trigger('submit')
    await flushPromises()
    expect(api.costs.renameMachine).toHaveBeenCalledWith({ label: 'Büro' })
    expect(closed()).toHaveLength(1)
  })

  it('lässt eine leere Bezeichnung nicht speichern und nennt einen Grund des Hauptprozesses', async () => {
    const { api, wrapper, field, save, closed } = await mountDialog('en')
    await field().setValue('   ')
    expect(save().attributes('disabled')).toBeDefined()
    api.answer(costs.renameMachine, () => ({ kind: 'failed', reason: 'io' }))
    await field().setValue('Office')
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(wrapper.get('[role="alert"]').text()).toBe('The label could not be saved.')
    expect(closed()).toHaveLength(0)
  })
})
