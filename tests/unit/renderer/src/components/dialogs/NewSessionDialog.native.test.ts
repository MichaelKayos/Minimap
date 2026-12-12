import { native, conversation } from '@src/shared/contract/native'
import { parse } from 'valibot'
import { accountId } from '@src/shared/sessions/native-values'
import { flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, it } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import SessionPreferences from '@src/renderer/src/components/dialogs/SessionPreferences.vue'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { mountDialog, startButton } from './new-session-dialog-fakes'
import { useStartupStore } from '@src/renderer/src/stores/startup'

it('erklärt die Voraussetzungen vor dem Speichern der persönlichen Vorauswahl', async () => {
  const { wrapper, api } = mountWithApp(SessionPreferences)
  expect(wrapper.text()).toContain('Claude Code')
  await wrapper.get('[data-kind=native]').trigger('click')
  expect(wrapper.get('[role=status]').text()).toContain('Windows x64')
  expect(api.settings.set).not.toHaveBeenCalled()
  await wrapper.get('.primary').trigger('click')
  expect(api.settings.set).toHaveBeenCalledWith({ key: 'preferredSessionKind', value: 'native' })
  wrapper.unmount()
})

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
  await wrapper.get('select.session-kind').setValue('native')
  await flushPromises()
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  await wrapper.get('button.sign-in').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Angemeldet')
  expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
  expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Prüfen')
  expect((wrapper.get('input[type=text]').element as HTMLInputElement).value).toBe('Plan')
  await wrapper.get('select.session-kind').setValue('terminal')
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
  expect(wrapper.get<HTMLSelectElement>('select.session-kind').element.value).toBe('native')
  expect(wrapper.text()).toContain('Codex')
  wrapper.unmount()
})

it('ersetzt einen verschwundenen Worktree erst nach ausdrücklicher Wahl und bietet bei abgelaufener Anmeldung den Browser an', async () => {
  const { wrapper, api } = await mountDialog({ name: '', prompt: 'Prüfen', worktree: '/gone' })
  api.answer(native.connection, () => ({ state: 'ready', subscription: true, accountId: parse(accountId, 'one') }))
  api.answer(native.capabilities, () => ({
    value: {
      version: '1',
      features: { stream: 'confirmed' },
      profiles: ['read-only'],
      models: [{ id: 'm', efforts: [], defaultEffort: null }]
    }
  }))
  api.answer(native.folders, () => ({ value: [{ key: 'root', path: '/repo', busy: true }] }))
  api.answer(native.open, () => ({ reason: 'expired' }))
  await wrapper.get('select.session-kind').setValue('native')
  await flushPromises()
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  expect(wrapper.get('#missing-location').text()).toContain('Worktree')
  await wrapper.get('select[aria-invalid=true]').setValue('root')
  await startButton(wrapper).trigger('click')
  await flushPromises()
  expect(wrapper.find('button.sign-in').exists()).toBe(true)
  expect(wrapper.get('[role=status]').text()).toContain('abgelaufen')
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Prüfen')
  wrapper.unmount()
})

it.each(['rename', 'start'])('bindet nach abgelehntem %s den neuen Ordner an eine neue Session', async (step) => {
  const { wrapper, api } = await mountDialog()
  api.answer(native.connection, () => ({ state: 'ready', subscription: true, accountId: parse(accountId, 'one') }))
  api.answer(native.capabilities, () => ({
    value: {
      version: '1',
      features: { stream: 'confirmed' },
      profiles: ['read-only'],
      models: [{ id: 'm', efforts: [], defaultEffort: null }]
    }
  }))
  api.answer(native.folders, () => ({
    value: [
      { key: 'a', path: '/a', busy: false },
      { key: 'b', path: '/b', busy: false }
    ]
  }))
  const a = 'b26ed63f-8ae6-4daa-9320-9e234eacb754'
  const b = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
  api.answer(native.open, (input) => {
    const sessionId = typeof input !== 'string' && input.folder === 'b' ? b : a
    return {
      value: parse(conversation, {
        snapshot: {
          sessionId,
          phase: 'free',
          accountId: 'one',
          providerId: 'codex',
          threadId: sessionId,
          sequence: 0,
          lastRun: null
        },
        history: []
      })
    }
  })
  api.answer(native.rename, ({ sessionId }) =>
    step === 'rename' && sessionId === a ? { reason: 'storage' } : { value: true }
  )
  api.answer(native.start, () => ({ reason: 'rate-limited' }))
  await wrapper.get('select.session-kind').setValue('native')
  await flushPromises()
  await wrapper.get('input[type=text]').setValue('Plan')
  await wrapper.get('textarea').setValue('Test')
  await startButton(wrapper).trigger('click')
  await flushPromises()
  await wrapper.findAll('.agent-options select').at(-1)!.setValue('b')
  await startButton(wrapper).trigger('click')
  await flushPromises()
  expect(api.native.open).toHaveBeenLastCalledWith({ providerId: 'codex', folder: 'b' })
  expect(api.native.start).toHaveBeenLastCalledWith(expect.objectContaining({ sessionId: b }))
  wrapper.unmount()
})
it('bricht beim Schließen keine Anmeldung aus einem anderen Fenster ab', async () => {
  const { wrapper, api } = await mountDialog()
  api.answer(native.connection, () => ({ state: 'signing-in', subscription: false, reason: 'busy' }))
  await wrapper.get('select.session-kind').setValue('native')
  await flushPromises()
  expect(wrapper.text()).toContain('Anmeldung')
  wrapper.unmount()
  expect(api.native.cancelSignIn).not.toHaveBeenCalled()
})
it('wiederholt nach fehlender Übersicht keinen angenommenen Auftrag', async () => {
  const { wrapper, api } = await mountDialog()
  const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
  const value = parse(conversation, {
    snapshot: {
      sessionId,
      phase: 'free',
      accountId: 'one',
      providerId: 'codex',
      threadId: sessionId,
      sequence: 0,
      lastRun: null
    },
    history: []
  })
  api.answer(native.connection, () => ({ state: 'ready', subscription: true, accountId: value.snapshot.accountId }))
  api.answer(native.capabilities, () => ({
    value: {
      version: '1',
      features: { stream: 'confirmed' },
      profiles: ['read-only'],
      models: [{ id: 'm', efforts: [], defaultEffort: null }]
    }
  }))
  api.answer(native.folders, () => ({ value: [{ key: 'a', path: '/a', busy: false }] }))
  api.answer(native.open, () => ({ value }))
  api.answer(native.start, () => ({ value }))
  api.native.overview.mockRejectedValue(new Error('IPC'))
  await wrapper.get('select.session-kind').setValue('native')
  await flushPromises()
  await wrapper.get('textarea').setValue('Test')
  await startButton(wrapper).trigger('click')
  await flushPromises()
  expect(wrapper.get('select.session-kind').attributes('disabled')).toBeDefined()
  expect(wrapper.get('textarea').attributes('readonly')).toBeDefined()
  expect(wrapper.findAll('.agent-options select').every((field) => field.attributes('disabled') !== undefined)).toBe(
    true
  )
  expect(startButton(wrapper).text()).toContain('Session öffnen')
  await startButton(wrapper).trigger('click')
  await flushPromises()
  expect(api.native.overview).toHaveBeenCalledTimes(2)
  expect(api.native.start).toHaveBeenCalledOnce()
  wrapper.unmount()
})
it.each([
  ['rate-limited', 'Kontingent'],
  ['not-entitled', 'keinen Codex-Zugang'],
  ['revoked', 'widerrufen'],
  ['expired', 'abgelaufen']
] as const)('erklärt %s im Startdialog', async (reason, expected) => {
  const { wrapper, api } = await mountDialog()
  api.answer(native.connection, () => ({
    state: reason === 'rate-limited' ? 'unavailable' : 'sign-in-required',
    subscription: false,
    reason
  }))
  await wrapper.get('select.session-kind').setValue('native')
  await flushPromises()
  expect(wrapper.text()).toContain(expected)
  wrapper.unmount()
})
