import { native } from '@src/shared/contract/native'
import { parse } from 'valibot'
import { accountId } from '@src/shared/sessions/native-values'
import { flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, it } from 'vitest'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { mountDialog, startButton } from './new-session-dialog-fakes'
import { useStartupStore } from '@src/renderer/src/stores/startup'

it('behält Name und Auftrag bei der Anmeldung und wechselt nur für diesen Start die Art', async () => {
  const { wrapper, api } = await mountDialog()
  api.answer(native.connection, () => ({ state: 'sign-in-required', subscription: false, reason: 'signed-out' }))
  api.answer(native.signIn, () => ({ state: 'ready', subscription: true, accountId: parse(accountId, 'one') }))
  api.answer(native.capabilities, () => ({
    value: {
      version: '1',
      features: { stream: 'confirmed' },
      profiles: ['read-only'],
      models: [{ id: 'm', efforts: [], defaultEffort: null }]
    }
  }))
  api.answer(native.folders, () => ({ value: [{ key: 'root', path: '/repo', busy: false }] }))
  await wrapper.get('input[type=text]').setValue('Plan')
  await wrapper.get('textarea').setValue('Prüfen')
  await wrapper.get('button[data-kind=native]').trigger('click')
  await flushPromises()
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  await wrapper.get('button.sign-in').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Angemeldet')
  expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
  expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Prüfen')
  expect((wrapper.get('input[type=text]').element as HTMLInputElement).value).toBe('Plan')
  await wrapper.get('button[data-kind=terminal]').trigger('click')
  await startButton(wrapper).trigger('click')
  expect(wrapper.emitted('start')).toHaveLength(1)
  expect(api.settings.set).not.toHaveBeenCalled()
  wrapper.unmount()
})
it('bietet die bevorzugte Agenten-Session auch bei fehlendem Claude an', async () => {
  const pinia = createPinia()
  useSettingsStore(pinia).values.preferredSessionKind = 'native'
  useStartupStore(pinia).problem = { missing: 'CLI', fix: { kind: 'install', command: '' }, details: '' }
  const { wrapper } = await mountDialog(undefined, {}, pinia)
  expect(wrapper.get('button[data-kind=native]').attributes('aria-pressed')).toBe('true')
  expect(wrapper.text()).toContain('Codex')
  wrapper.unmount()
})
