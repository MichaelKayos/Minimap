import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { targets } from '@src/shared/provider-settings'
import { parse } from 'valibot'
import { accountId } from '@src/shared/sessions/native-values'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import { conversation, native } from '@src/shared/contract/native'
import { session } from '@tests/unit/builders'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import { mountDialog, startButton } from './new-session-dialog-fakes'
import type { FakeApiOverrides, FakeApi } from '@tests/unit/fake-api'

function chatFixture(api: FakeApi) {
  const id = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
  const value = parse(conversation, {
    snapshot: {
      phase: 'free',
      sessionId: id,
      providerId: 'codex',
      accountId: 'one',
      threadId: id,
      sequence: 0,
      lastRun: null
    },
    history: []
  })
  api.answer(native.capabilities, () => ({
    value: {
      version: '1',
      features: { stream: 'confirmed', sandbox: 'confirmed' },
      profiles: ['read-only'],
      models: [{ id: 'm', efforts: [], defaultEffort: null }]
    }
  }))
  return { id, value }
}
const initial = {
  primary: targets.background,
  folder: targets.chat,
  last: null,
  remember: true,
  disabled: [],
  file: null,
  policy: null
}
it('verweigert eine portable Lesevorlage im Terminal auch per Tastatur', async () => {
  const { wrapper, api } = await mountDialog({
    name: 'Prüfung',
    prompt: 'Text',
    agent: { mode: 'portable', requires: ['read-only'] }
  })
  expect(wrapper.text()).toContain('Die Vorlage erfordert')
  await wrapper.get('dialog').trigger('keydown', { key: 'Enter', ctrlKey: true })
  expect(wrapper.emitted('start')).toBeUndefined()
  expect(api.newSession.start).not.toHaveBeenCalled()
  expect(api.workflow.saveTemplate).not.toHaveBeenCalled()
  wrapper.unmount()
})
it('bestätigt die Rechte der Vorlage neu, wenn eine vorige Wahl zurückkehrt', async () => {
  const { wrapper, api } = await mountDialog({
    name: 'Prüfung',
    prompt: 'Text',
    agent: { mode: 'bound', target: targets.background }
  })
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  await wrapper.get('label.move-ticket input').setValue(true)
  expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
  await wrapper.get('select.session-provider').setValue('codex')
  await wrapper.get('select.session-provider').setValue('claude')
  await flushPromises()
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Text')
  expect(api.workflow.saveTemplate).not.toHaveBeenCalled()
  wrapper.unmount()
})
const providers: FakeApiOverrides['providers'] = {
  preferences: async () => ({ value: initial }),
  targets: async () => Object.values(targets),
  offer: async (input) => ({
    value: {
      target: input.instanceId === targets.direct.instanceId ? targets.direct : targets.background,
      state: 'ready',
      actions: ['start'],
      options: { models: [], profiles: [] }
    }
  }),
  remember: async () => ({ value: initial })
}

it('prüft das Angebot bei abgeschlossener Startprüfung neu und verwirft die verspätete Antwort', async () => {
  let finish = () => {}
  const pending = new Promise<{ reason: 'checking' }>((resolve) => {
    finish = () => resolve({ reason: 'checking' })
  })
  const offer = vi.fn(providers.offer!).mockReturnValueOnce(pending)
  const { wrapper, pinia, api } = await mountDialog(
    { name: '', prompt: '', target: targets.background },
    { providers: { ...providers, offer } }
  )
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  useStartupStore(pinia).claude = { state: 'ok' }
  await flushPromises()
  finish()
  await flushPromises()
  expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
  expect(structuredClone(api.providers.offer.mock.calls[0]?.[0])).toEqual(targets.background)
  wrapper.unmount()
})
it('verhindert einen Start im Hauptordner beim Wechsel mit neu gewähltem Worktree und behält den Entwurf', async () => {
  const worktreeForm = {
    base: 'main',
    bases: ['main'],
    short: 'a',
    dirty: false,
    names: { name: 'x', branch: 'b', path: '/tree' }
  }
  const { wrapper, api } = await mountDialog(
    { name: '', prompt: 'Text', target: targets.background },
    { providers, newSession: { worktreeForm: async () => worktreeForm } }
  )
  await wrapper.get('select.worktree-choice').setValue('new')
  await wrapper.get('textarea').setValue('Mein bearbeiteter Auftrag')
  await wrapper.get('select.session-provider').setValue('codex')
  await flushPromises()
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  await wrapper.get('select.session-kind').setValue('native')
  await flushPromises()
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  expect(wrapper.text()).toContain('Worktree')
  await wrapper.get('dialog').trigger('keydown', { key: 'Enter', ctrlKey: true })
  expect(api.native.open).not.toHaveBeenCalled()
  expect(api.shell.startAgent).not.toHaveBeenCalled()
  await wrapper.get('select.session-provider').setValue('claude')
  await wrapper.get('select.session-kind').setValue('terminal')
  expect(wrapper.get<HTMLSelectElement>('select.worktree-choice').element.value).toBe('new')
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Mein bearbeiteter Auftrag')
  wrapper.unmount()
})
it('erlaubt den Direktstart bei ausdrücklich gewähltem Hauptordner', async () => {
  const { wrapper } = await mountDialog(
    { name: '', prompt: '', worktree: 'none', target: targets.direct },
    { providers }
  )
  expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
  wrapper.unmount()
})
it.each([true, false])(
  'behält den Worktree im Chat und fällt bei fehlender Bindung nie auf den Hauptordner zurück (%s)',
  async (known) => {
    const worktreeForm = { base: 'main', bases: ['main'], short: 'a', dirty: false }
    const { wrapper, pinia, api } = await mountDialog(
      { name: '', prompt: 'Text', target: targets.background },
      { providers, newSession: { worktreeForm: async () => worktreeForm } }
    )
    useWorktreesStore(pinia).worktrees = [
      {
        path: '/linked',
        branch: 'b',
        base: 'main',
        owner: { kind: 'feature', feature: 'x' },
        state: { kind: 'clean' },
        since: 0
      }
    ]
    const { value } = chatFixture(api)
    api.answer(native.connection, () => ({ state: 'ready', subscription: true, accountId: value.snapshot.accountId }))

    api.answer(native.folders, () => ({
      value: [
        { key: 'root', path: '/repo', busy: false },
        ...(known ? [{ key: 'linked', path: '/linked', busy: false }] : [])
      ]
    }))
    api.answer(native.open, () => ({ reason: 'busy' }))
    await flushPromises()
    await wrapper.get('select.worktree-choice').setValue('/linked')
    await wrapper.get('select.session-provider').setValue('codex')
    await wrapper.get('select.session-kind').setValue('native')
    await flushPromises()
    await wrapper.get('dialog').trigger('keydown', { key: 'Enter', ctrlKey: true })
    await flushPromises()
    if (known) expect(api.native.open).toHaveBeenCalledWith({ providerId: 'codex', folder: 'linked' })
    else expect(api.native.open).not.toHaveBeenCalled()
    wrapper.unmount()
  }
)
it('beachtet ausdrückliche Wahl, Vorlage, Ordner und globale Vorgabe in dieser Reihenfolge', async () => {
  for (const [preset, folder, expected] of [
    [{ target: targets.background, templateTarget: targets.direct }, targets.chat, 'terminal'],
    [{ templateTarget: targets.direct }, targets.chat, 'terminal:codex'],
    [{}, targets.chat, 'native'],
    [{}, null, 'terminal']
  ] as const) {
    const { wrapper } = await mountDialog(
      { name: '', prompt: '', ...preset },
      { providers: { ...providers, preferences: async () => ({ value: { ...initial, folder } }) } }
    )
    expect(wrapper.get<HTMLSelectElement>('select.session-kind').element.value).toBe(expected)
    wrapper.unmount()
  }
})
it('startet das direkte Terminal nur ausdrücklich und ohne die Rechte der vorigen Wahl', async () => {
  const { wrapper, pinia, api } = await mountDialog(
    { name: 'Entwurf', prompt: 'Test', target: targets.background },
    { providers }
  )
  const start = vi
    .spyOn(useShellsStore(pinia), 'startAgent')
    .mockResolvedValueOnce({ reason: 'flag-locked' })
    .mockResolvedValueOnce({ value: true })
  await wrapper.findAll('#new-session-options select')[2]!.setValue('full')
  await wrapper.get('select.session-provider').setValue('codex')
  await flushPromises()
  expect(start).not.toHaveBeenCalled()
  expect(wrapper.find('#new-session-options').exists()).toBe(false)
  const submit = () => wrapper.get('dialog').trigger('keydown', { key: 'Enter', ctrlKey: true })
  await submit()
  await flushPromises()
  expect(start).toHaveBeenCalledWith({ instanceId: 'codex', name: 'Entwurf', prompt: 'Test' })
  expect(api.providers.remember).not.toHaveBeenCalled()
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Test')
  expect(wrapper.findAll('[role=alert]').map((alert) => alert.text())).toContain('Flag gesperrt')
  await submit()
  await flushPromises()
  expect(api.providers.remember).toHaveBeenCalledWith(targets.direct)
  expect(wrapper.emitted('cancel')).toHaveLength(1)
  wrapper.unmount()
})
it('fällt bei gesperrtem Ziel nicht auf eine andere Session zurück', async () => {
  const { wrapper, api } = await mountDialog(
    { name: '', prompt: 'Test', target: targets.direct },
    {
      providers: {
        ...providers,
        preferences: async () => ({ value: { ...initial, disabled: [targets.direct.instanceId] } })
      }
    }
  )
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  await wrapper.get('dialog').trigger('keydown', { key: 'Enter', ctrlKey: true })
  expect(wrapper.emitted('start')).toBeUndefined()
  expect(api.native.open).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('öffnet nach dem Anmelden erst mit Strg+Enter den Chat und behält die Nachricht beim Wechsel', async () => {
  const { wrapper, api, pinia } = await mountDialog(
    { name: '', prompt: 'Auftrag', target: targets.background },
    { providers }
  )
  const { id, value } = chatFixture(api)
  api.answer(native.connection, () => ({ state: 'sign-in-required', subscription: false, reason: 'signed-out' }))
  api.answer(native.signIn, () => ({ state: 'ready', subscription: true, accountId: value.snapshot.accountId }))

  api.answer(native.folders, () => ({ value: [{ key: 'root', path: '/repo', busy: false }] }))
  api.answer(native.open, () => ({ value }))
  api.answer(native.start, () => ({ value }))
  api.answer(native.overview, () => ({ revision: 1, sessions: [session({ id })] }))
  const show = vi.spyOn(useNewSessionStore(pinia), 'showAgent').mockImplementation(() => {})
  await wrapper.get('select.session-provider').setValue('codex')
  await wrapper.get('select.session-kind').setValue('native')
  await flushPromises()
  api.answer(native.connection, () => ({ state: 'ready', subscription: true, accountId: value.snapshot.accountId }))
  await wrapper.get('button.sign-in').trigger('click')
  await flushPromises()
  expect(api.native.open).not.toHaveBeenCalled()
  await wrapper.get('select.session-kind').setValue('terminal:codex')
  await wrapper.get('select.session-kind').setValue('native')
  await flushPromises()
  expect(wrapper.get<HTMLTextAreaElement>('textarea').element.value).toBe('Auftrag')
  await wrapper.get('dialog').trigger('keydown', { key: 'Enter', ctrlKey: true })
  await flushPromises()
  expect(api.native.start).toHaveBeenCalledWith(expect.objectContaining({ prompt: 'Auftrag' }))
  expect(show).toHaveBeenCalledOnce()
  expect(api.providers.remember).toHaveBeenCalledWith(targets.chat)
  wrapper.unmount()
})

const ready = { state: 'ready', subscription: true, accountId: parse(accountId, 'user') } as const
function catalogue(model: string): { value: NativeCapabilities } {
  return {
    value: {
      version: '1',
      features: {
        stream: 'confirmed',
        sandbox: 'confirmed',
        'file-approval': 'confirmed',
        'command-approval': 'confirmed'
      },
      profiles: ['read-only', 'approval'],
      models: [{ id: model, efforts: [], defaultEffort: null }]
    }
  }
}
async function setup() {
  const mounted = await mountDialog(undefined, {
    providers: { targets: async () => [targets.background, targets.chat, targets.claudeChat] }
  })
  const { api } = mounted
  api.answer(native.connection, () => ready)
  api.answer(native.capabilities, (id) => catalogue(id + '-model'))
  api.answer(native.folders, () => ({ value: [{ key: 'root', path: '/root', busy: false }] }))
  return mounted
}

it('prüft Claude Code nach externer Anmeldung erneut und bietet keine Minimap-Anmeldung an', async () => {
  const { wrapper, api } = await setup()
  api.answer(native.connection, (id) =>
    id === 'claude' ? { state: 'sign-in-required', subscription: false, reason: 'signed-out' } : ready
  )
  await wrapper.get('.session-provider').setValue('codex')
  await flushPromises()
  const provider = wrapper.get<HTMLSelectElement>('.session-provider')
  expect(provider.element.value).toBe('codex')
  await provider.setValue('claude')
  await flushPromises()
  expect(wrapper.get('.agent-options [role=status]').text()).toContain('Melde das Konto an')
  expect(wrapper.get('.claude-hint').text()).toContain('Abgerechnet')
  expect(wrapper.find('.sign-in').exists()).toBe(false)
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  api.answer(native.connection, () => ready)
  await wrapper.get('.agent-options .access button').trigger('click')
  await flushPromises()
  expect(api.native.connection).toHaveBeenLastCalledWith('claude')
  expect(api.native.signIn).not.toHaveBeenCalled()
  expect(wrapper.find('.sign-out').exists()).toBe(false)
  expect(wrapper.get('.agent-options').text()).toContain('claude-model')
  expect(startButton(wrapper).attributes('disabled')).toBeUndefined()
  wrapper.unmount()
})

it('verwirft einen verspäteten Codex-Katalog nach der Wahl von Claude Code', async () => {
  const { wrapper, api } = await setup()
  let release!: () => void
  const gate = new Promise<void>((resolve) => {
    release = resolve
  })
  api.answer(native.capabilities, async (id) => {
    if (id === 'codex') await gate
    return catalogue(id + '-model')
  })
  await wrapper.get('.session-provider').setValue('codex')
  await flushPromises()
  expect(api.native.capabilities).toHaveBeenCalledWith('codex')
  await wrapper.get('.session-provider').setValue('claude')
  await flushPromises()
  release()
  await flushPromises()
  expect(wrapper.get('.agent-options').text()).toContain('claude-model')
  expect(wrapper.get('.agent-options').text()).not.toContain('codex-model')
  wrapper.unmount()
})

it('wählt bei jedem Anbieterwechsel wieder dessen erste Modellvorgabe', async () => {
  const { wrapper, api } = await setup()
  api.answer(native.capabilities, (id) => {
    const data = catalogue(id === 'claude' ? 'default' : 'codex-model')
    data.value.models.push({ id: 'sonnet', efforts: [], defaultEffort: null })
    return data
  })
  await wrapper.get('.session-provider').setValue('codex')
  await flushPromises()
  const choose = wrapper.get('.session-provider')
  const model = () => wrapper.get<HTMLSelectElement>('.agent-options .field select')
  await model().setValue('sonnet')
  await choose.setValue('claude')
  await flushPromises()
  expect(model().element.value).toBe('default')
  await model().setValue('sonnet')
  await choose.setValue('codex')
  await flushPromises()
  expect(model().element.value).toBe('codex-model')
  wrapper.unmount()
})

it('öffnet bei unverändertem Ordner nach Anbieterwechsel eine neue Session mit dem richtigen Modell', async () => {
  const { wrapper, api } = await setup()
  const codex = 'b26ed63f-8ae6-4daa-9320-9e234eacb754'
  const claude = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
  api.answer(native.open, (input) => {
    const providerId = typeof input === 'string' ? input : input.providerId
    const sessionId = providerId === 'claude' ? claude : codex
    return {
      value: parse(conversation, {
        snapshot: {
          sessionId,
          providerId,
          phase: 'free',
          accountId: 'user',
          threadId: sessionId,
          sequence: 0,
          lastRun: null
        },
        history: []
      })
    }
  })
  api.answer(native.start, () => ({ reason: 'rate-limited' }))
  await wrapper.get('.session-provider').setValue('codex')
  await flushPromises()
  await wrapper.get('textarea').setValue('Prüfen')
  await startButton(wrapper).trigger('click')
  await flushPromises()
  expect(api.native.start).toHaveBeenCalledWith(expect.objectContaining({ sessionId: codex }))
  await wrapper.get('.session-provider').setValue('claude')
  await flushPromises()
  await startButton(wrapper).trigger('click')
  await flushPromises()
  expect(api.native.open).toHaveBeenLastCalledWith({ providerId: 'claude', folder: 'root' })
  expect(api.native.start).toHaveBeenLastCalledWith(
    expect.objectContaining({
      sessionId: claude,
      prompt: 'Prüfen',
      options: { model: 'claude-model', effort: null, profile: 'approval', shell: true }
    })
  )
  expect(wrapper.get('.agent-options [role=alert]').text()).toContain('Nutzungslimit')
  wrapper.unmount()
})

it.each([
  ['missing', 'not-installed', 'Installiere die Claude Code CLI'],
  ['incompatible', 'unsupported', 'Agenten-Session'],
  ['unavailable', 'offline', 'im Terminal']
] as const)('erklärt den Zustand %s für Claude Code', async (state, reason, hint) => {
  const { wrapper, api } = await setup()
  api.answer(native.connection, () => ({ state, reason, subscription: false }))
  await wrapper.get('.session-provider').setValue('codex')
  await wrapper.get('.session-provider').setValue('claude')
  await flushPromises()
  expect(wrapper.get('.agent-options [role=status]').text()).toContain(hint)
  expect(startButton(wrapper).attributes('disabled')).toBeDefined()
  wrapper.unmount()
})

it.each([targets.chat, targets.claudeChat, targets.direct])(
  'sperrt das bevorzugte Studio-Ziel $instanceId $kind ohne Wechsel',
  async (target) => {
    const { wrapper, api } = await mountDialog(
      { name: 'Studio', prompt: 'Probe', prototype: 'pr-01m9k00000000000aa' },
      { providers: { ...providers, preferences: async () => ({ value: { ...initial, folder: target } }) } }
    )
    expect(wrapper.get<HTMLSelectElement>('select.session-provider').element.value).toBe(target.instanceId)
    expect(startButton(wrapper).attributes('disabled')).toBeDefined()
    expect(wrapper.text()).toContain('Studio-Rückmeldungen')
    await wrapper.get('dialog').trigger('keydown', { key: 'Enter', ctrlKey: true })
    expect(wrapper.emitted('start')).toBeUndefined()
    expect(api.native.open).not.toHaveBeenCalled()
    expect(api.shell.startAgent).not.toHaveBeenCalled()
    expect(api.newSession.start).not.toHaveBeenCalled()
    await wrapper.get('select.session-provider').setValue('claude')
    await wrapper.get('select.session-kind').setValue('terminal')
    await flushPromises()
    await startButton(wrapper).trigger('click')
    expect(wrapper.emitted('start')).toHaveLength(1)
    wrapper.unmount()
  }
)
