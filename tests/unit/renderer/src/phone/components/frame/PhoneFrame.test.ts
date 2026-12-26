/** Die Hülle allein: welche Region wann dasteht. */
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import PhoneFrame from '@src/renderer/src/phone/components/frame/PhoneFrame.vue'

const slots = { gate: 'Eingang', notice: 'Hinweis', list: 'Liste', view: 'Ansicht', navigation: 'Navigation' }
const frame = (props: { wide: boolean; detail: boolean; closed: boolean }) =>
  mount(PhoneFrame, { props, slots, attachTo: document.body })

it('zeigt schmal Liste oder Ansicht, breit beide, dazu Hinweis und Navigation', async () => {
  const page = frame({ wide: false, detail: false, closed: false })
  expect(page.text()).toBe('HinweisListeNavigation')
  expect(page.get('.master').isVisible()).toBe(true)
  await page.setProps({ detail: true })
  expect(page.get('.master').isVisible()).toBe(false)
  expect(page.get('.view').text()).toBe('Ansicht')
  await page.setProps({ wide: true })
  expect(page.get('.master').isVisible()).toBe(true)
  page.unmount()
})

it('zeigt ohne Zugang nur den Eingang', () => {
  const page = frame({ wide: true, detail: true, closed: true })
  expect(page.text()).toBe('Eingang')
  page.unmount()
})
