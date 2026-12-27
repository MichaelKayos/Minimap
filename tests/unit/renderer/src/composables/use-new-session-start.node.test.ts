import { describe, expect, it, vi } from 'vitest'
import { nextTick, reactive, ref } from 'vue'
import { useNewSessionStart } from '@src/renderer/src/composables/use-new-session-start'
import type { SubmitServices } from '@src/renderer/src/composables/use-new-session-submit'
import { m } from '@src/renderer/src/composables/use-i18n'
import type { DialogPreset } from '@src/renderer/src/sessions/dialog-preset'
import { emptyNewSessionInput } from '@src/renderer/src/sessions/new-session-form'
import type { ProviderTarget } from '@src/shared/sessions/provider-target'

const terminal = { instanceId: 'claude', kind: 'terminal' } as ProviderTarget
const nativeTarget = { instanceId: 'claude', kind: 'native' } as ProviderTarget

function setup(preset?: DialogPreset, selected: ProviderTarget = terminal) {
  const input = reactive({ ...emptyNewSessionInput(), model: 'opus' as const })
  const state = {
    kind: ref('claude'),
    native: ref(selected.kind === 'native'),
    chatBlocked: ref(false),
    signingIn: ref(false),
    readiness: ref<'ready' | 'sign-in' | 'blocked'>('ready'),
    ready: ref(true),
    agent: ref({ canStart: true, accepted: false, locked: false, profile: 'p', start: vi.fn(), check: vi.fn() })
  }
  const services = {
    launchDirect: vi.fn(),
    remember: vi.fn(),
    showAgent: vi.fn(),
    start: vi.fn(),
    close: vi.fn()
  }
  const start = useNewSessionStart(
    {
      preset,
      input,
      target: { kind: state.kind, native: state.native, direct: false, available: true, selected, status: 'bereit' },
      startHint: undefined,
      ready: state.ready,
      selectedProviderBlocked: false,
      invalidChoice: false,
      directLink: false,
      chatBlocked: state.chatBlocked,
      account: {
        id: 'claude',
        readiness: state.readiness,
        located: (target) => target,
        account: undefined,
        signingIn: state.signingIn,
        signInDone: () => true,
        reason: undefined
      },
      moveTicket: false,
      link: undefined,
      agent: () => state.agent.value,
      settleFolder: () => true,
      settleLink: () => true,
      requestedWorktree: () => undefined,
      modifier: 'ctrlKey'
    },
    services as unknown as SubmitServices
  )
  return { start, input, state, services }
}

const configured = {
  agent: { mode: 'configured', target: terminal, model: 'opus', effort: null, profile: 'default' }
} as DialogPreset

describe('useNewSessionStart (ob und wie der Dialog startet)', () => {
  it('der Knopf öffnet die angenommene Session statt zu starten (infrastructure/27)', () => {
    const { start, state } = setup()
    const label = start.startLabel.value
    state.agent.value = { ...state.agent.value, accepted: true }
    expect(start.startLabel.value).not.toBe(label)
  })

  it('meldet erst das Konto an und startet mit einem gesperrten nichts (mehrere-konten/08)', () => {
    const { start, state, services } = setup()
    const label = start.startLabel.value
    state.readiness.value = 'sign-in'
    expect(start.startLabel.value).toBe(m().accounts.signIn)
    start.submit()
    expect(state.signingIn.value).toBe(true)
    state.readiness.value = 'blocked'
    expect([start.startBlocked.value, start.startLabel.value]).toEqual([true, label])
    start.submit()
    expect(services.start).not.toHaveBeenCalled()
  })

  it('ohne Vorlage startet das Terminal, sobald es bereit ist', () => {
    const { start, state } = setup()
    expect(start.startBlocked.value).toBe(false)
    state.ready.value = false
    expect(start.startBlocked.value).toBe(true)
  })

  it('eine Vorlage mit Agent will bestätigt sein; ein Wechsel nimmt die Bestätigung zurück', async () => {
    const { start, input } = setup(configured)
    expect(start.confirmLabel.value).toBe(m().providerSettings.confirmTerminal)
    expect(start.startBlocked.value).toBe(true)
    start.confirmed.value = true
    expect(start.startBlocked.value).toBe(false)
    input.profile = 'read-only'
    await nextTick()
    expect(start.confirmed.value).toBe(false)
  })

  it('ein anderes Modell als in der Vorlage passt nicht: kein Start', () => {
    const { start, input } = setup(configured)
    start.confirmed.value = true
    input.model = 'sonnet' as never
    expect(start.templateIncompatible.value).toBe(true)
    expect(start.startBlocked.value).toBe(true)
  })

  it('kann das Studio nicht mit dem Ziel starten, sagt der Zustand das', () => {
    const { start } = setup({ prototype: 'p1' } as DialogPreset, nativeTarget)
    expect(start.targetStatus.value).toBe(m().sessionDialogs.newSession.unsupportedStudio)
    expect(start.chat.value).toBeUndefined()
  })

  it('im Chat zeigt es den Agenten, mit „Neuer Worktree“ erst das Anlegen', () => {
    const { start, state } = setup(undefined, nativeTarget)
    expect(start.chat.value).toBe(nativeTarget)
    expect(start.provisionTarget.value).toBeUndefined()
    state.chatBlocked.value = true
    expect(start.chat.value).toBeUndefined()
    expect(start.provisionTarget.value).toBe(nativeTarget)
    expect(start.startBlocked.value).toBe(true)
  })

  it('Strg+Enter startet einmal je Druck', () => {
    const { start, services } = setup()
    const press = (fields: Partial<KeyboardEvent>) =>
      ({ key: 'Enter', ctrlKey: true, repeat: false, isComposing: false, preventDefault: vi.fn(), ...fields }) as never
    start.keydown(press({ repeat: true }))
    expect(services.start).not.toHaveBeenCalled()
    start.keydown(press({}))
    expect(services.start).toHaveBeenCalledTimes(1)
  })

  it('ein Wechsel von Art, Anbieter oder Profil verwirft die offene Bestätigung von `full` (cli-aufrufe/41)', async () => {
    const { start, input, state, services } = setup()
    input.profile = 'full'
    await nextTick()
    for (const change of [
      () => (input.profile = 'workspace'),
      () => (input.providerId = 'gemini'),
      () => (state.kind.value = 'anders')
    ]) {
      start.submit()
      expect(start.fullPending.value).toBe(true)
      change()
      await nextTick()
      expect(start.fullPending.value).toBe(false)
      input.profile = 'full'
      input.providerId = 'claude'
      await nextTick()
    }
    start.confirmFull()
    expect(services.start).not.toHaveBeenCalled()
  })
})
