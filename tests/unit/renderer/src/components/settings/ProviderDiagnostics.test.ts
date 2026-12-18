import { native } from '@src/shared/contract/native'
import { expect, it, vi } from 'vitest'
import { parse } from 'valibot'
import { accountId } from '@src/shared/sessions/native-values'
import { flushPromises } from '@vue/test-utils'
import { mountWithApp } from '@tests/unit/mount'
import { messagesFor } from '@src/shared/i18n'
import { targets } from '@src/shared/provider-settings'
import { useProviderSettingsStore } from '@src/renderer/src/stores/provider-settings'
import { recovery } from '@src/renderer/src/sessions/provider-diagnostics'
import ProviderDiagnostics from '@src/renderer/src/components/settings/ProviderDiagnostics.vue'

it.each(['signed-out', 'expired', 'wrong-account', 'rate-limited', 'unsupported-version', 'connection-lost'] as const)(
  'gibt für %s in beiden Sprachen eine konkrete Abhilfe',
  (reason) => {
    const key = recovery(reason)
    const de = messagesFor('de').providerSettings
    const en = messagesFor('en').providerSettings
    expect(de[key]).not.toBe(de.failed)
    expect(en[key]).not.toBe(en.failed)
    expect(de[key]).not.toBe(en[key])
  }
)

it('prüft lokal ohne Modell, Anmeldung oder Profiländerung und gibt nur freigegebene Felder aus', async () => {
  const executable = vi.fn(async () => ({ value: 'C:/PRIVATE_PATH/codex.exe' }))
  const { wrapper, api } = mountWithApp(ProviderDiagnostics, { api: { providers: { executable } } })
  const store = useProviderSettingsStore()
  store.choices = [targets.direct]
  store.current = {
    primary: targets.chat,
    folder: null,
    last: null,
    file: 'C:/PRIVATE_PATH/codex.exe',
    direct: true,
    remember: false,
    disabled: [],
    policy: { trusted: true, models: ['PROMPT_TOKEN'] }
  }
  store.connection = { state: 'ready', subscription: true, accountId: parse(accountId, 'ACCOUNT_ID') }
  store.version = '1.2.3-SECRET_TOKEN'
  expect(executable).not.toHaveBeenCalled()
  await wrapper.get('button.inspect').trigger('click')
  await flushPromises()
  expect(executable).toHaveBeenCalledExactlyOnceWith('test')
  expect(api.native.connection).not.toHaveBeenCalled()
  expect(api.native.signIn).not.toHaveBeenCalled()
  expect(api.providers.savePreferences).not.toHaveBeenCalled()
  expect(api.providers.offer).not.toHaveBeenCalled()
  expect(wrapper.find('pre').exists()).toBe(false)
  await wrapper.get('button.preview').trigger('click')
  const report = wrapper.get('pre').text()
  expect(report).toContain('ready')
  expect(report).not.toMatch(/PRIVATE_PATH|PROMPT_TOKEN|ACCOUNT_ID|SECRET_TOKEN/)
  wrapper.unmount()
})

it('zeigt den lokalen Protokollnachweis auch ohne Anmeldung getrennt von der Versionsnummer', async () => {
  const { wrapper, api } = mountWithApp(ProviderDiagnostics)
  api.answer(native.runtime, (id) =>
    id === 'claude'
      ? { value: { version: '2.1.346', protocol: 'approval', reason: null } }
      : { value: { version: '0.176.0', protocol: 'read-only', reason: null } }
  )
  const labels = messagesFor('de').providerSettings
  await wrapper.get('.inspect').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('2.1.346')
  expect(wrapper.text()).toContain('0.176.0')
  expect(wrapper.text()).toContain(labels.qualified)
  expect(wrapper.text()).toContain(labels.compatible)
  api.answer(native.runtime, () => ({ value: { version: '1.0.0', protocol: 'blocked', reason: 'incompatible' } }))
  await wrapper.get('.inspect').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain(labels.incompatible)
  expect(wrapper.text()).not.toContain(labels.qualified)
  expect(api.native.connection).not.toHaveBeenCalled()
  wrapper.unmount()
})
it('erklärt die fehlende CLI und wiederholt den Test nicht automatisch', async () => {
  const executable = vi.fn(async () => ({ reason: 'not-installed' as const }))
  const { wrapper } = mountWithApp(ProviderDiagnostics, { api: { providers: { executable } } })
  useProviderSettingsStore().choices = [targets.direct]
  await wrapper.get('button.inspect').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain(messagesFor('de').providerSettings.missing)
  expect(executable).toHaveBeenCalledOnce()
  wrapper.unmount()
})
