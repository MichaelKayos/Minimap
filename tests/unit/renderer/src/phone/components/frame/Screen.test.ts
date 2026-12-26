/** Die Bausteine einer Ansicht: Kopf, Inhalt, Fuß und der Hinweis darin. */
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import ScreenNotice from '@src/renderer/src/phone/components/frame/ScreenNotice.vue'
import ScreenView from '@src/renderer/src/phone/components/frame/ScreenView.vue'

it('ordnet Kopf, Inhalt und Fuß', () => {
  const view = mount(ScreenView, { slots: { footer: 'Fuß', default: 'Inhalt', header: 'Kopf' } })
  expect(view.text()).toBe('KopfInhaltFuß')
})

it('zeigt einen Hinweis nur mit Text und liest einen Fehler sofort vor', async () => {
  const notice = mount(ScreenNotice, { props: { text: undefined } })
  expect(notice.find('.notice').exists()).toBe(false)
  await notice.setProps({ text: 'Session gestartet' })
  expect(notice.get('[role="status"]').text()).toBe('Session gestartet')
  await notice.setProps({ alert: true })
  expect(notice.get('[role="alert"]').text()).toBe('Session gestartet')
})
