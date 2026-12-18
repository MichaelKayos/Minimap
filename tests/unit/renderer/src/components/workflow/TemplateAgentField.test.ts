import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { targets } from '@src/shared/provider-settings'
import { providers } from '@src/shared/contract/providers'
import type { ProviderOffer } from '@src/shared/sessions/provider-offer'
import TemplateAgentField from '@src/renderer/src/components/workflow/TemplateAgentField.vue'

const bound = { mode: 'bound' as const, target: targets.chat }
const offer: ProviderOffer = {
  value: {
    target: targets.chat,
    state: 'ready',
    actions: ['start'],
    options: { models: [{ id: 'm', efforts: ['high'], defaultEffort: null }], profiles: ['read-only'] }
  }
}
it('ändert nur den Entwurf und bindet portable Anforderungen oder ein registriertes Ziel', async () => {
  const { wrapper, api } = mountWithApp(TemplateAgentField)
  await flushPromises()
  const list = wrapper.get('select.agent-target')
  for (const choice of ['terminal', 'native', 'read-only']) {
    await list.setValue(choice)
    expect(wrapper.emitted('change')?.at(-1)).toEqual([{ mode: 'portable', requires: [choice] }])
  }
  await list.setValue('1')
  expect(wrapper.emitted('change')?.at(-1)).toEqual([bound])
  await wrapper.setProps({ value: bound })
  await list.setValue('')
  expect(wrapper.emitted('change')?.at(-1)).toEqual([undefined])
  expect(api.workflow.saveTemplate).not.toHaveBeenCalled()
  wrapper.unmount()
})
it('übernimmt nur angebotene Modelle und entfernt die alte Auswahl nach Ablehnung', async () => {
  const { wrapper, api } = mountWithApp(TemplateAgentField, { props: { value: bound } })
  api.answer(providers.offer, () => offer)
  await flushPromises()
  const load = wrapper.get('.configuration button')
  await load.trigger('click')
  await flushPromises()
  await wrapper.get('.configuration select').setValue('m')
  const configured = {
    mode: 'configured' as const,
    target: targets.chat,
    model: 'm',
    effort: null,
    profile: 'read-only' as const
  }
  expect(wrapper.emitted('change')?.at(-1)).toEqual([configured])
  await wrapper.setProps({ value: configured })
  await wrapper.get('.configuration label:last-of-type select').setValue('high')
  expect(wrapper.emitted('change')?.at(-1)).toEqual([{ ...configured, effort: 'high' }])
  await wrapper.get('.configuration select').setValue('')
  expect(wrapper.emitted('change')?.at(-1)).toEqual([bound])
  api.answer(providers.offer, () => ({ reason: 'permission-required' }))
  await load.trigger('click')
  await flushPromises()
  expect(wrapper.find('.configuration select').exists()).toBe(false)
  wrapper.unmount()
})
it('ignoriert verspätete Angebote nach einem Zielwechsel und bleibt bei IPC-Fehler ohne Modelle', async () => {
  const { wrapper, api } = mountWithApp(TemplateAgentField, { props: { value: bound } })
  let finish = () => {}
  api.answer(
    providers.offer,
    () =>
      new Promise<ProviderOffer>((resolve) => {
        finish = () => resolve(offer)
      })
  )
  await flushPromises()
  const load = wrapper.get('.configuration button')
  await load.trigger('click')
  await flushPromises()
  await wrapper.setProps({ value: { mode: 'bound', target: targets.background } })
  finish()
  await flushPromises()
  expect(wrapper.find('.configuration select').exists()).toBe(false)
  api.providers.offer.mockRejectedValueOnce(new Error('intern'))
  await load.trigger('click')
  await flushPromises()
  expect(wrapper.find('.configuration select').exists()).toBe(false)
  wrapper.unmount()
})
