import { mount } from '@vue/test-utils'
import { afterEach, expect, it } from 'vitest'
import { setLanguage } from '@src/renderer/src/composables/use-i18n'
import RemoteDevices from '@src/renderer/src/components/sessions/RemoteDevices.vue'

afterEach(() => setLanguage('de'))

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

it('zeigt ein Recht erst als gegeben, wenn der Rechner es meldet', async () => {
  const phone = { id: crypto.randomUUID(), name: 'iPhone', until: 0, control: false, start: false }
  const details = { devices: [phone], fingerprint: '', custom: false, firewall: 'unknown' as const, checked: true }
  const wrapper = mount(RemoteDevices, { props: { details, pending: false, inviting: false } })
  const control = wrapper.get<HTMLInputElement>('.device input')
  await control.setValue(true)
  expect(wrapper.emitted('change')).toEqual([[{ device: phone.id, control: true }]])
  expect(control.element.checked).toBe(false)
  await wrapper.setProps({ details: { ...details, devices: [{ ...phone, control: true }] } })
  expect(control.element.checked).toBe(true)
})

it('nennt das Ablaufdatum in der Sprache der App', () => {
  const until = new Date(2027, 2, 25, 12).getTime()
  const phone = { id: crypto.randomUUID(), name: 'iPhone', until, control: false, start: false }
  const details = { devices: [phone], fingerprint: '', custom: false, firewall: 'unknown' as const, checked: true }
  const expiry = (language: 'de' | 'en') => {
    setLanguage(language)
    return mount(RemoteDevices, { props: { details, pending: false, inviting: false } })
      .get('.device small')
      .text()
  }
  expect(expiry('de')).toBe('Gültig bis 25.3.2027')
  expect(expiry('en')).toContain('3/25/2027')
})
