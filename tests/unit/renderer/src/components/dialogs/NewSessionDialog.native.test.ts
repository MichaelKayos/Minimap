import { native, conversation } from '@src/shared/contract/native'
import { targets } from '@src/shared/provider-settings'
import { parse } from 'valibot'
import { accountId } from '@src/shared/sessions/native-values'
import { flushPromises } from '@vue/test-utils'
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { session } from '@tests/unit/builders'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { mountDialog, startButton, ticketPreset } from './new-session-dialog-fakes'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'
import { useViewStore } from '@src/renderer/src/stores/view'

it('das Zahnrad bei der Session-Art schließt den Dialog wie Abbrechen und öffnet danach die Gruppe Anbieter (app-rahmen/76)', async () => {
  const { wrapper } = await mountDialog()
  const view = useViewStore()
  const navigate = view.navigate.bind(view)
  let closedBefore: number | undefined
  vi.spyOn(view, 'navigate').mockImplementation((steps) => {
    closedBefore = wrapper.emitted('cancel')?.length
    return navigate(steps)
  })
  const gear = wrapper.get('button[aria-label="Anbieter"]')
  expect(gear.attributes('aria-haspopup')).toBeUndefined()
  await gear.trigger('click')
  await flushPromises()
  expect(wrapper.emitted('cancel')).toHaveLength(1)
  expect(closedBefore).toBe(1)
  expect(view.page).toBe('settings')
  expect(useSettingsPageStore().jump).toBe('providers')
  expect(wrapper.emitted('start')).toBeUndefined()
  wrapper.unmount()
})

it('behält Name und Auftrag bei der Anmeldung und wechselt nur für diesen Start die Art', async () => {
  const { wrapper, api } = await mountDialog()
  api.answer(native.connection, () => ({ state: 'sign-in-required', subscription: false, reason: 'signed-out' }))
  api.answer(native.signIn, () => ({ state: 'ready', subscription: true, accountId: parse(accountId, 'one') }))
  api.answer(native.capabilities, () => ({
    value: {
      version: '1',
      features: { stream: 'confirmed', sandbox: 'confirmed' },
      profiles: ['read-only'],
      models: [{ id: 'm', efforts: [], defaultEffort: null }]
    }
  }))
  api.answer(native.folders, () => ({ value: [{ key: 'root', path: '/repo', busy: false }] }))
  await wrapper.get('input[type=text]').setValue('Plan')
  await wrapper.get('textarea').setValue('Prüfen')
  await wrapper.get('select.session-provider').setValue('codex')
  await flushPromises()
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  await wrapper.get('button.sign-in').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('Angemeldet')
  expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
  expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toBe('Prüfen')
  expect((wrapper.get('input[type=text]').element as HTMLInputElement).value).toBe('Plan')
  await wrapper.get('select.session-provider').setValue('claude')
  await flushPromises()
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
      features: { stream: 'confirmed', sandbox: 'confirmed' },
      profiles: ['read-only'],
      models: [{ id: 'm', efforts: [], defaultEffort: null }]
    }
  }))
  api.answer(native.folders, () => ({ value: [{ key: 'root', path: '/repo', busy: true }] }))
  api.answer(native.open, () => ({ reason: 'expired' }))
  await wrapper.get('select.session-provider').setValue('codex')
  await flushPromises()
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  expect(wrapper.get('#missing-location').text()).toContain('Worktree')
  await wrapper.get('select[aria-invalid=true]').setValue('root')
  await startButton(wrapper).trigger('click')
  await flushPromises()
  expect(wrapper.find('button.sign-in').exists()).toBe(true)
  expect(wrapper.get('.agent-options [role=status]').text()).toContain('abgelaufen')
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Prüfen')
  wrapper.unmount()
})

it.each(['rename', 'start'])('bindet nach abgelehntem %s den neuen Ordner an eine neue Session', async (step) => {
  const { wrapper, api } = await mountDialog()
  api.answer(native.connection, () => ({ state: 'ready', subscription: true, accountId: parse(accountId, 'one') }))
  api.answer(native.capabilities, () => ({
    value: {
      version: '1',
      features: { stream: 'confirmed', sandbox: 'confirmed' },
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
  await wrapper.get('select.session-provider').setValue('codex')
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
  await wrapper.get('select.session-provider').setValue('codex')
  await flushPromises()
  expect(wrapper.text()).toContain('Anmeldung')
  wrapper.unmount()
  expect(api.native.cancelSignIn).not.toHaveBeenCalled()
})
it('bricht nur die eigene Anmeldung beim Wechsel zu Claude ab und ignoriert die verspätete Antwort', async () => {
  const { wrapper, api } = await mountDialog(undefined, {
    providers: { targets: async () => [targets.background, targets.chat, targets.claudeChat] }
  })
  const signedOut = { state: 'sign-in-required', subscription: false, reason: 'signed-out' } as const
  const ready = { state: 'ready', subscription: true, accountId: parse(accountId, 'user') } as const
  api.answer(native.connection, () => signedOut)
  let finish = () => {}
  api.answer(native.signIn, () => new Promise<typeof ready>((resolve) => (finish = () => resolve(ready))))
  api.answer(native.cancelSignIn, () => signedOut)
  await wrapper.get('.session-provider').setValue('codex')
  await flushPromises()
  await wrapper.get('.sign-in').trigger('click')
  await flushPromises()
  await wrapper.get('.session-provider').setValue('claude')
  finish()
  await flushPromises()
  expect(api.native.cancelSignIn).toHaveBeenCalledExactlyOnceWith('codex')
  expect(api.native.capabilities).not.toHaveBeenCalled()
  expect(wrapper.get('.agent-options [role=status]').text()).toContain('Melde dich in Claude Code')
  wrapper.unmount()
  expect(api.native.cancelSignIn).toHaveBeenCalledOnce()
})

it('fragt vor der Codex-Abmeldung und bleibt bei laufender Arbeit angemeldet', async () => {
  const { wrapper, api, pinia } = await mountDialog()
  const dialogs = useDialogsStore(pinia)
  api.answer(native.connection, () => ({ state: 'ready', subscription: true, accountId: parse(accountId, 'user') }))
  api.answer(native.capabilities, () => ({ reason: 'offline' }))
  api.answer(native.folders, () => ({ value: [] }))
  api.answer(native.signOut, () => ({ state: 'unavailable', subscription: false, reason: 'busy' }))
  await wrapper.get('.session-provider').setValue('codex')
  await flushPromises()
  const signOut = wrapper.get('.sign-out')
  await signOut.trigger('click')
  expect(dialogs.question?.title).toBe('Codex abmelden')
  dialogs.answer(false)
  await flushPromises()
  expect(api.native.signOut).not.toHaveBeenCalled()
  await signOut.trigger('click')
  dialogs.answer(true)
  await flushPromises()
  expect(api.native.signOut).toHaveBeenCalledExactlyOnceWith('codex')
  expect(wrapper.get('.agent-options [role=alert]').text()).toContain('läuft noch ein Auftrag')
  expect(wrapper.find('.sign-out').exists()).toBe(true)
  wrapper.unmount()
})

it.each(['read-only', 'approval', 'coding'] as const)(
  'sendet den ersten Auftrag mit %s genau einmal und behält die Ticketzuordnung',
  async (profile) => {
    const { wrapper, api, pinia } = await mountDialog(ticketPreset)
    const show = vi.spyOn(useNewSessionStore(pinia), 'showAgent').mockImplementation(() => {})
    const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
    const agent = session({ id: sessionId, kind: 'native', status: 'free', location: 'app' })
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
        features: {
          stream: 'confirmed',
          sandbox: 'confirmed',
          'command-approval': 'confirmed',
          'file-approval': 'confirmed'
        },
        profiles: ['read-only', 'approval'],
        models: [{ id: 'm', efforts: [], defaultEffort: null }]
      }
    }))
    api.answer(native.folders, () => ({ value: [{ key: 'a', path: '/a', busy: false }] }))
    api.answer(native.open, () => ({ value }))
    api.answer(native.rename, () => ({ value: true }))
    api.answer(native.start, () => ({ value }))
    api.native.overview.mockRejectedValueOnce(new Error('IPC')).mockResolvedValue({ revision: 1, sessions: [agent] })
    await wrapper.get('select.session-provider').setValue('codex')
    await flushPromises()
    const permissions = wrapper.get<HTMLSelectElement>('.start-profile')
    expect(permissions.element.value).toBe('read-only')
    await permissions.setValue(profile)
    await wrapper.get('textarea').setValue('Test')
    await startButton(wrapper).trigger('click')
    const move = wrapper.get<HTMLInputElement>('.move-ticket input')
    expect(move.element.disabled).toBe(true)
    await flushPromises()
    expect(move.element.disabled).toBe(true)
    // Auch eine nachträgliche Änderung des Modells darf die begonnene Zuordnung nicht ersetzen.
    move.element.checked = false
    await move.trigger('change')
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
    expect(api.native.start).toHaveBeenCalledWith(
      expect.objectContaining({
        options: {
          profile: profile === 'coding' ? 'approval' : profile,
          model: 'm',
          effort: null,
          ...(profile === 'coding' ? { shell: true } : {})
        }
      })
    )
    expect(show).toHaveBeenCalledExactlyOnceWith(agent, { path: ticketPreset.ticket!.path, stage: 'doing' })
    wrapper.unmount()
  }
)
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
  await wrapper.get('select.session-provider').setValue('codex')
  await flushPromises()
  expect(wrapper.text()).toContain(expected)
  wrapper.unmount()
})
