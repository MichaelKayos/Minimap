import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { defaultQuietHours } from '@src/shared/agent-inbox/quiet-hours'
import InboxAlerts from '@src/renderer/src/components/agent-inbox/InboxAlerts.vue'
import { useInboxViewStore } from '@src/renderer/src/stores/inbox-view'
it('aktiviert Desktop-Hinweise ausdrücklich und übernimmt nur die gewählten Klassen', async () => {
  const updateView = vi.fn().mockResolvedValue(true)
  const { wrapper, pinia } = mountWithApp(InboxAlerts, { api: { inbox: { updateView } }, language: 'en' })
  const memory = useInboxViewStore(pinia)
  expect(wrapper.get<HTMLInputElement>('input[name=alerts]').element.disabled).toBe(true)
  // Geschrieben wird erst nach dem Laden des Gedächtnisses (app-rahmen/87).
  memory.ready = true
  await flushPromises()
  const toggle = wrapper.find<HTMLInputElement>('input[name=alerts]')
  const question = wrapper.find<HTMLInputElement>('input[name=alerts-question]')
  expect(wrapper.text()).toContain('Desktop notifications')
  expect(toggle.element.checked).toBe(false)
  expect(question.element.disabled).toBe(true)
  await toggle.setValue(true)
  expect(question.element.disabled).toBe(false)
  await question.setValue(false)
  expect(memory.state.notices?.enabled).toBe(true)
  expect(memory.state.notices?.kinds).not.toContain('question')
  expect(updateView).toHaveBeenCalledTimes(2)
  expect(wrapper.find('[data-setting=alerts]').exists()).toBe(true)
  wrapper.unmount()
})

it('stellt die Ruhezeit mit Von und Bis ein; sie ist zuerst aus und übersteht das Umschalten der Hinweise', async () => {
  const updateView = vi.fn().mockResolvedValue(true)
  const { wrapper, pinia } = mountWithApp(InboxAlerts, { api: { inbox: { updateView } } })
  const memory = useInboxViewStore(pinia)
  memory.ready = true
  await flushPromises()
  const box = (name: string) => wrapper.get<HTMLInputElement>(`input[name=${name}]`)
  await box('alerts').setValue(true)
  expect(box('quiet').element.checked).toBe(false)
  expect(wrapper.find('input[name=quiet-from]').exists()).toBe(false)
  await box('quiet').setValue(true)
  expect(wrapper.text()).toContain('Ruhezeit von')
  await box('quiet-from').setValue('21:30')
  await box('quiet-to').setValue('')
  await box('alerts').setValue(false)
  await box('alerts').setValue(true)
  expect(memory.state.quiet).toEqual({ ...defaultQuietHours, enabled: true, from: '21:30' })
  wrapper.unmount()
})
