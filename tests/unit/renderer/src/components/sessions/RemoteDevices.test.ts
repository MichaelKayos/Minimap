import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import RemoteDevices from '@src/renderer/src/components/sessions/RemoteDevices.vue'

it('vergibt „Sessions starten“ getrennt vom Recht für Freigaben', async () => {
  const id = crypto.randomUUID()
  const phone = { id, name: 'iPhone', until: 0, control: true, start: false }
  const details = { devices: [phone], fingerprint: '', custom: false, firewall: 'unknown', checked: true } as const
  const wrapper = mount(RemoteDevices, {
    props: { details: { ...details, devices: [phone] }, pending: false, inviting: false }
  })
  const start = wrapper.findAll('label').find((label) => label.text() === 'Sessions starten erlauben')!
  expect(start.get('input').element.checked).toBe(false)
  await start.get('input').trigger('change')
  expect(wrapper.emitted('change')).toEqual([[{ device: id, start: true }]])
})
