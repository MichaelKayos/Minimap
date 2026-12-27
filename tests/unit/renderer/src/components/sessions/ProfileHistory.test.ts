import { flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { sid } from '@tests/fakes/session-id'
import ProfileHistory from '@src/renderer/src/components/sessions/ProfileHistory.vue'

it('behält bei ausgefallener Folgeseite den Verlauf als Text ohne Sendemöglichkeit', async () => {
  const discover = vi
    .fn()
    .mockResolvedValueOnce({ value: { kind: 'list', items: [{ title: 'Lesen', key: 'a' }] } })
    .mockResolvedValueOnce({
      value: {
        kind: 'history',
        items: [
          { kind: 'user', text: 'Frage' },
          { kind: 'assistant', text: '<b>Antwort</b>' },
          { kind: 'approval', text: '' }
        ],
        next: 'b'
      }
    })
    .mockResolvedValueOnce({ reason: 'timeout' })
  const { wrapper } = mountWithApp(ProfileHistory, {
    language: 'de',
    props: { sessionId: sid('a') },
    api: { native: { discover } }
  })
  await flushPromises()
  await wrapper.get('.entry').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Freigabeanfrage im Verlauf')
  expect(wrapper.find('b').exists()).toBe(false)
  await wrapper.findAll('button').at(-1)?.trigger('click')
  await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toContain('nicht verfügbar')
  expect(wrapper.text()).toContain('<b>Antwort</b>')
  expect(wrapper.find('textarea').exists()).toBe(false)
  wrapper.unmount()
})
