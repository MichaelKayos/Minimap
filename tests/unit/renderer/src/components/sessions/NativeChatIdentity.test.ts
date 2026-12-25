import { flushPromises } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import NativeChatIdentity from '@src/renderer/src/components/sessions/NativeChatIdentity.vue'
import { useAccountsStore } from '@src/renderer/src/stores/accounts'
import { useProviderSettingsStore } from '@src/renderer/src/stores/provider-settings'
import { FURTHER, twoAccounts } from '../../accounts.testutil'
import { sid } from '@tests/fakes/session-id'

it('nennt im Chat zwischen Anbieter und Art das Konto, nur bei mehr als einem (mehrere-konten/14)', async () => {
  const { wrapper } = mountWithApp(NativeChatIdentity, {
    props: { sessionId: sid('s1'), title: 'Chat', status: 'free', providerId: FURTHER }
  })
  expect(wrapper.get('.kind').text()).toBe('Claude Code · Chat')
  useAccountsStore().accounts = twoAccounts
  await flushPromises()
  expect(wrapper.get('.kind').text()).toBe('Claude Code · Arbeit · Chat')
  expect(wrapper.get('.kind').attributes('title')).toBe('Claude Code · Arbeit · Chat')
})

it('sagt als Wort, dass das Konto in diesem Projekt aus ist (mehrere-konten/19)', async () => {
  const { wrapper } = mountWithApp(NativeChatIdentity, {
    props: { sessionId: sid('s1'), title: 'Chat', status: 'free', providerId: FURTHER }
  })
  expect(wrapper.find('.account-off').exists()).toBe(false)
  useProviderSettingsStore().current = { folderAccounts: ['claude'] } as never
  await flushPromises()
  expect(wrapper.get('.account-off').text()).toBe('Konto in diesem Projekt aus')
})
