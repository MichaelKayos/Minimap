import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { native } from '@src/shared/contract/native'
import { accountId } from '@src/shared/sessions/native-values'
import type { NativeCapabilities, NativeConnection } from '@src/shared/sessions/native-provider'
import { useProviderSettingsStore } from '@src/renderer/src/stores/provider-settings'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import ProviderConnections from '@src/renderer/src/components/settings/ProviderConnections.vue'

const ready: NativeConnection = { state: 'ready', subscription: true, accountId: parse(accountId, 'test') }
const capabilities: NativeCapabilities = {
  version: '1.2.3',
  models: [{ id: 'm', efforts: [], defaultEffort: null }],
  profiles: ['read-only'],
  features: { stream: 'confirmed', sandbox: 'confirmed' }
}
function setup() {
  const { wrapper, api, pinia } = mountWithApp(ProviderConnections)
  const store = useProviderSettingsStore(pinia)
  api.answer(native.connection, () => ready)
  api.answer(native.capabilities, () => ({ value: capabilities }))
  return { wrapper, api, store, pinia, status: () => wrapper.get('[role=status]').text() }
}
it('zeigt den Stand von Anmeldung, Version und Abmeldung einschließlich einer gesperrten Abmeldung', async () => {
  const { wrapper, api, store, status } = setup()
  expect(status()).toBe('Nicht geprüft')
  api.answer(native.connection, () => ({ state: 'sign-in-required', subscription: false, reason: 'signed-out' }))
  await wrapper.get('.row button').trigger('click')
  await flushPromises()
  expect(status()).toContain('ChatGPT-Konto')
  api.answer(native.signIn, () => ready)
  await wrapper.get('.row button:last-child').trigger('click')
  await flushPromises()
  expect(status()).toContain('Angemeldet · Version 1.2.3')
  expect(store.capabilities).toBe('ready')
  api.answer(native.signOut, () => ({ state: 'unavailable', subscription: false, reason: 'busy' }))
  await wrapper.get('.row button:last-child').trigger('click')
  await flushPromises()
  expect(status()).toBe('Belegt')
  expect(store.version).toBe('')
  expect(store.capabilities).toBeUndefined()
  wrapper.unmount()
})
it('prüft Claude über die CLI und lässt die Anmeldung bei Claude Code', async () => {
  const { wrapper, api } = setup()
  const box = wrapper.get('.claude-chat')
  api.answer(native.connection, () => ({ state: 'sign-in-required', subscription: false, reason: 'signed-out' }))
  await box.get('button').trigger('click')
  await flushPromises()
  expect(api.native.connection).toHaveBeenCalledWith('claude')
  expect(box.text()).toContain('Claude Code')
  expect(box.findAll('button')).toHaveLength(1)
  expect(api.native.signIn).not.toHaveBeenCalled()
  api.answer(native.connection, () => ready)
  await box.get('button').trigger('click')
  await flushPromises()
  expect(box.get('[role=status]').text()).toContain('bereit')
  wrapper.unmount()
})
it('verwirft eine verspätete Anmeldung nach Abbruch', async () => {
  const { wrapper, api, store, status } = setup()
  let finish = () => {}
  api.answer(
    native.signIn,
    () =>
      new Promise<NativeConnection>((resolve) => {
        finish = () => resolve(ready)
      })
  )
  api.answer(native.cancelSignIn, () => ({ state: 'sign-in-required', subscription: false, reason: 'canceled' }))
  const pending = store.access('signIn')
  await flushPromises()
  expect(status()).toContain('Anmeldung im Browser')
  await wrapper.get('.row button').trigger('click')
  await flushPromises()
  finish()
  await pending
  expect(store.login).toBe(false)
  expect(store.connection).toMatchObject({ reason: 'canceled' })
  expect(api.native.capabilities).not.toHaveBeenCalled()
  wrapper.unmount()
})
it('überschreibt einen neuen Verbindungsstand nicht mit einer späten Modellliste', async () => {
  const { wrapper, api, store, status } = setup()
  let finish = () => {}
  api.answer(
    native.capabilities,
    () =>
      new Promise<{ value: NativeCapabilities }>((resolve) => {
        finish = () => resolve({ value: capabilities })
      })
  )
  const pending = store.access('connection')
  await flushPromises()
  api.answer(native.connection, () => ({ state: 'signing-in', subscription: false, reason: 'busy' }))
  await store.access('connection')
  finish()
  await pending
  expect(status()).toContain('Anmeldung im Browser')
  expect(store.version).toBe('')
  expect(store.capabilities).toBeUndefined()
  wrapper.unmount()
})
it('meldet abgelehnte Fähigkeiten, fehlende Schutzmaßnahmen und einen IPC-Ausfall als Zustand, ohne Hinweissatz', async () => {
  const { wrapper, api, store, status } = setup()
  api.answer(native.capabilities, () => ({ reason: 'permission-required' }))
  await store.access('connection')
  expect(store.capabilities).toBe('permission-required')
  // Entscheidung 8 (app-rahmen/86): keine erklärenden Sätze unter den Prüfungen.
  expect(wrapper.text()).not.toContain('Regeln für diesen Ordner')
  expect(wrapper.find('small').exists()).toBe(false)
  api.answer(native.capabilities, () => ({
    value: { ...capabilities, version: 'interner Text', features: { stream: 'confirmed' } }
  }))
  await store.access('connection')
  expect(store.capabilities).toBe('unsupported')
  expect(status()).not.toContain('interner Text')
  api.answer(native.capabilities, () => ({ value: { ...capabilities, profiles: [] } }))
  await store.access('connection')
  expect(store.capabilities).toBe('unsupported')
  api.native.signIn.mockRejectedValueOnce(new Error('intern'))
  await store.access('signIn')
  expect(store.login).toBe(false)
  expect(store.connection).toMatchObject({ state: 'unavailable' })
  expect(status()).toContain('nicht erreichbar')
  wrapper.unmount()
})
it('zeigt den CLI-Status aller registrierten Anbieter als Wort inkl. agy login und Prüfen-Button', async () => {
  const { wrapper, api, pinia } = setup()
  const startup = useStartupStore(pinia)
  startup.providersStatus = {
    state: 'ok',
    anyReady: true,
    providers: [
      { id: 'claude', state: 'ready', version: '2.1.0' },
      { id: 'gemini', state: 'signed-out' }
    ]
  }
  await flushPromises()
  const overview = wrapper.get('.cli-status')
  expect(overview.text()).toContain('Claude Code')
  expect(overview.text()).toContain('claude')
  expect(overview.text()).toContain('bereit')
  expect(overview.text()).toContain('2.1.0')
  expect(overview.text()).toContain('Gemini')
  expect(overview.text()).toContain('agy')
  expect(overview.text()).toContain('Anmeldung nötig')
  expect(overview.text()).toContain('agy login')

  await overview.get('button.cli-recheck').trigger('click')
  await flushPromises()
  expect(api.app.recheckProviders).toHaveBeenCalled()
  wrapper.unmount()
})
