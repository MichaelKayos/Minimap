import { flushPromises } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import type { ClaudeStatus } from '@src/shared/claude-check'
import { de } from '@src/shared/i18n/de'
import { useNewSessionStore } from '@src/renderer/src/stores/new-session'
import { useDialogsStore } from '@src/renderer/src/stores/dialogs'
import { useShellsStore } from '@src/renderer/src/stores/shells'
import { useStartupStore } from '@src/renderer/src/stores/startup'
import { useViewStore } from '@src/renderer/src/stores/view'
import { useWorkflowStateStore } from '@src/renderer/src/stores/workflow-state'
import { useWorktreesStore } from '@src/renderer/src/stores/worktrees'
import NewSessionCard from '@src/renderer/src/components/sessions/NewSessionCard.vue'
import { sid } from '@tests/fakes/session-id'
import { template } from '../workflow/workflow-fixture'
import { targets } from '@src/shared/provider-settings'

const failed: ClaudeStatus = { state: 'failed', missing: 'fehlt', fix: { kind: 'install', command: 'x' }, details: '' }

const mountCard = (status: ClaudeStatus = failed, props: { worktree?: string } = {}) =>
  mountWithApp(NewSessionCard, {
    props,
    stubs: { TemplateSplitButton: true },
    api: {
      app: { claudeStatus: () => Promise.resolve(status) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    }
  })

describe('NewSessionCard ohne Claude Code (app-rahmen/32)', () => {
  it('zeigt die Terminalvorgabe des Ordners und wechselt bei unbekannter Vorgabe in den Dialog', async () => {
    const value = {
      primary: targets.background,
      folder: targets.direct,
      last: null,
      direct: true,
      remember: false,
      disabled: [],
      file: null,
      policy: null
    }
    const { wrapper, api } = mountWithApp(NewSessionCard, {
      stubs: { TemplateSplitButton: true },
      api: {
        providers: { preferences: async () => ({ value }), targets: async () => Object.values(targets) },
        newSession: { choices: async () => ({ folder: '' }) }
      }
    })
    await flushPromises()
    expect(wrapper.get('button.new-session').text()).toContain(de.providerSettings.direct)
    api.providers.preferences.mockResolvedValue({ reason: 'storage' })
    await wrapper.get('button.new-session').trigger('click')
    await flushPromises()
    expect(api.newSession.start).not.toHaveBeenCalled()
    expect(useDialogsStore().open?.kind).toBe('new-session')
    wrapper.unmount()
  })
  it('öffnet bei fehlendem Claude Code die Wahl der Session-Art', async () => {
    const { wrapper, api } = mountCard()
    useStartupStore().follow()
    await flushPromises()
    expect(wrapper.get('.claude-unavailable').text()).toBe(de.environment.background.claudeUnavailable)
    const button = wrapper.get('button.new-session')
    expect(button.attributes('disabled')).toBeUndefined()
    expect(button.attributes('title')).toBe(de.environment.background.claudeUnavailable)
    expect(wrapper.get('button.new-options').attributes('disabled')).toBeUndefined()
    await button.trigger('click')
    expect(useDialogsStore().open?.kind).toBe('new-session')
    expect(api.newSession.start).not.toHaveBeenCalled()
  })

  it('„Neues Terminal“ bleibt an und öffnet eine Shell, denn sie braucht kein Claude (terminal/42)', async () => {
    const { wrapper } = mountCard()
    useStartupStore().follow()
    await flushPromises()
    const button = wrapper.get('.new-actions > button.new-terminal')
    expect(button.text()).toBe('Neues Terminal')
    expect(button.attributes('disabled')).toBeUndefined()
    expect(button.attributes('title')).toBeUndefined()
    await button.trigger('click')
    expect(useShellsStore().shells.map(({ id }) => id)).toEqual(['1'])
    expect(useViewStore().contentOf(useViewStore().activePane)).toEqual({ kind: 'shell', shell: '1' })
  })

  it('öffnet bereits vor der ersten Antwort die Optionen', async () => {
    const { wrapper } = mountWithApp(NewSessionCard, {
      stubs: { TemplateSplitButton: true },
      api: {
        app: { claudeStatus: () => new Promise<ClaudeStatus>(() => undefined) },
        newSession: { choices: () => Promise.resolve({ folder: '' }) }
      }
    })
    useStartupStore().follow()
    await flushPromises()
    expect(wrapper.get('button.new-session').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('button.new-session').attributes('title')).toBe(de.environment.background.claudePending)
  })

  it('bleibt während der Claude-Prüfung erreichbar', async () => {
    const { wrapper, api } = mountCard({ state: 'checking' })
    useStartupStore().follow()
    await flushPromises()
    expect(wrapper.get('.claude-pending').text()).toBe(de.environment.background.claude)
    expect(wrapper.get('button.new-session').attributes('disabled')).toBeUndefined()
    expect(wrapper.get('button.new-options').attributes('disabled')).toBeUndefined()
    api.emit('app.claudeStatusChanged', { state: 'ok' })
    await flushPromises()
    expect(wrapper.find('.claude-pending').exists()).toBe(false)
    expect(wrapper.get('button.new-session').attributes('disabled')).toBeUndefined()
  })
})

describe('NewSessionCard: Schalter „Worktree“ (worktree-management/05)', () => {
  it('zeigt ohne verfügbare CLI die Zielwahl und öffnet bei Ausfall den Dialog statt eines Ersatzstarts', async () => {
    const { wrapper, api } = mountCard()
    useStartupStore().follow()
    api.providers.offer.mockResolvedValue({ reason: 'not-installed' })
    await wrapper.get('button.quick-arrow').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('Codex · Chat')
    await wrapper.get('.quick-targets .list button').trigger('click')
    await flushPromises()
    expect(useDialogsStore().open).toMatchObject({
      kind: 'new-session',
      preset: { target: { instanceId: 'claude', kind: 'terminal' } }
    })
    expect(api.newSession.start).not.toHaveBeenCalled()
    wrapper.unmount()
  })
  it('ohne Git aus mit dem Wort; mit Git umgelegt startet „Neue Session“ in einem neuen Worktree', async () => {
    const { wrapper, api } = mountCard({ state: 'ok' })
    useStartupStore().follow()
    await flushPromises()
    const toggle = wrapper.get('label.worktree-switch')
    const box = () => toggle.get('input[type="checkbox"]').element as HTMLInputElement
    expect(box().disabled).toBe(true)

    const worktrees = useWorktreesStore()
    worktrees.support = 'none'
    await flushPromises()
    expect(toggle.text()).toBe('Kein Git')

    worktrees.support = 'git'
    await flushPromises()
    expect(toggle.text()).toBe('Worktree')
    expect(box().checked).toBe(false)
    await toggle.get('input').setValue(true)
    expect(box().checked).toBe(true)

    api.newSession.worktreeForm.mockResolvedValue({
      base: 'main',
      bases: ['main'],
      dirty: false,
      short: 'ab12',
      names: { name: 'n', branch: 'minimap/n', path: '/r/n' }
    })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await wrapper.get('button.new-session').trigger('click')
    await flushPromises()
    expect(api.newSession.worktreeForm).toHaveBeenCalledWith({})
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({
        request: expect.objectContaining({ worktree: { kind: 'new', base: 'main', short: 'ab12' } })
      })
    )
  })

  it('mit der Voreinstellung des Ordners ist er gedrückt', async () => {
    const { wrapper } = mountCard({ state: 'ok' })
    useWorktreesStore().support = 'git'
    useWorkflowStateStore().config = { worktreeDefault: true } as never
    await flushPromises()
    expect((wrapper.get('.worktree-switch input[type="checkbox"]').element as HTMLInputElement).checked).toBe(true)
  })

  it('in der Ansicht des Hauptordners ohne Schalter; „Neue Session“ startet dort, auch mit Voreinstellung (Q29)', async () => {
    const { wrapper, api } = mountCard({ state: 'ok' }, { worktree: 'none' })
    useStartupStore().follow()
    useWorktreesStore().support = 'git'
    useWorkflowStateStore().config = { worktreeDefault: true } as never
    await flushPromises()
    expect(wrapper.find('.worktree-switch').exists()).toBe(false)
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: sid('neu') })
    await wrapper.get('button.new-session').trigger('click')
    await flushPromises()
    expect(api.newSession.worktreeForm).not.toHaveBeenCalled()
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({ request: expect.not.objectContaining({ worktree: expect.anything() }) })
    )
  })
})

describe('NewSessionCard: Vorlage und Optionen (session-templates/07)', () => {
  const TemplateSplitButton = { name: 'TemplateSplitButton', emits: ['start'], template: '<span />' }
  const mountReady = () =>
    mountWithApp(NewSessionCard, {
      stubs: { TemplateSplitButton },
      api: {
        app: { claudeStatus: () => Promise.resolve({ state: 'ok' }) },
        newSession: { choices: () => Promise.resolve({ folder: '' }) }
      }
    })

  it('„Weiter“ in der Auswahl öffnet „Neue Session“ mit dem geänderten Prompt und startet nichts', async () => {
    const { wrapper, api } = mountReady()
    await flushPromises()
    const openDialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => undefined)
    const worktree = template('worktree', { name: 'Worktree vorbereiten', prompt: 'Bereite vor.' })
    wrapper
      .getComponent(TemplateSplitButton)
      .vm.$emit('start', { template: worktree, text: 'Bereite vor, dann warte.' })
    expect(openDialog).toHaveBeenCalledWith({ name: '', prompt: 'Bereite vor, dann warte.', worktree: undefined })
    expect(api.newSession.start).not.toHaveBeenCalled()
  })

  it('„Mit Optionen“ öffnet „Neue Session“ ohne Prompt', async () => {
    const { wrapper } = mountReady()
    await flushPromises()
    const openDialog = vi.spyOn(useNewSessionStore(), 'openDialog').mockImplementation(() => undefined)
    await wrapper.get('.new-actions > button.new-options').trigger('click')
    expect(openDialog).toHaveBeenCalledWith()
  })
})

describe('NewSessionCard: „Neue Session“ mit Alt (testing/46)', () => {
  it('öffnet mit gedrückter Alt-Taste den Dialog „Neue Session“, statt gleich zu starten', async () => {
    const { wrapper, api } = mountCard({ state: 'ok' })
    useStartupStore().follow()
    await flushPromises()
    await wrapper.get('button.new-session').trigger('click', { altKey: true })
    await flushPromises()
    expect(useDialogsStore().open?.kind).toBe('new-session')
    expect(api.newSession.start).not.toHaveBeenCalled()
  })
})

describe('NewSessionCard: gemerkte Wahl (Feinschliff 16, U10)', () => {
  it('zeigt die gemerkte Wahl kurz unter „Neue Session“ und nimmt sie weg, sobald sie vergessen ist', async () => {
    const { wrapper, api } = mountWithApp(NewSessionCard, {
      stubs: { TemplateSplitButton: true },
      api: {
        app: { claudeStatus: () => Promise.resolve({ state: 'ok' }) },
        newSession: { choices: () => Promise.resolve({ folder: '', model: 'opus', profile: 'read-only' }) }
      }
    })
    useStartupStore().follow()
    await flushPromises()
    expect(wrapper.get('button.new-session .quick-choices').text()).toBe('opus · read-only')
    // „Zurücksetzen“ im Dialog vergisst die Wahl; der Hauptprozess meldet den neuen Stand.
    api.emit('newSession.choicesChanged', { folder: '' })
    await flushPromises()
    expect(wrapper.find('.quick-choices').exists()).toBe(false)
  })
})
