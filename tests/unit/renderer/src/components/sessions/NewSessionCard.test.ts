import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { ClaudeStatus } from '../../../../../../src/shared/claude-check'
import { de } from '../../../../../../src/shared/i18n/de'
import { useStartupStore } from '../../../../../../src/renderer/src/stores/startup'
import { useWorkflowStore } from '../../../../../../src/renderer/src/stores/workflow'
import { useWorktreesStore } from '../../../../../../src/renderer/src/stores/worktrees'
import NewSessionCard from '../../../../../../src/renderer/src/components/sessions/NewSessionCard.vue'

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
  it('ist aus, wenn Claude Code nicht verfügbar ist, und sagt das (Wort und Tooltip)', async () => {
    const { wrapper, api } = mountCard()
    useStartupStore().follow()
    await flushPromises()
    expect(wrapper.get('.claude-unavailable').text()).toBe(de.environment.background.claudeUnavailable)
    const button = wrapper.get('button.new-session')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.attributes('title')).toBe(de.environment.background.claudeUnavailable)
    expect(wrapper.get('button.new-options').attributes('disabled')).toBeDefined()
    await button.trigger('click')
    expect(api.newSession.start).not.toHaveBeenCalled()
  })

  it('ist schon aus, bevor der Hauptprozess den Stand nennt', async () => {
    const { wrapper } = mountWithApp(NewSessionCard, {
      stubs: { TemplateSplitButton: true },
      api: {
        app: { claudeStatus: () => new Promise<ClaudeStatus>(() => undefined) },
        newSession: { choices: () => Promise.resolve({ folder: '' }) }
      }
    })
    useStartupStore().follow()
    await flushPromises()
    expect(wrapper.get('button.new-session').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button.new-session').attributes('title')).toBe(de.environment.background.claudePending)
  })

  it('ist aus, solange Claude Code geprüft wird, und sagt das', async () => {
    const { wrapper, api } = mountCard({ state: 'checking' })
    useStartupStore().follow()
    await flushPromises()
    expect(wrapper.get('.claude-pending').text()).toBe(de.environment.background.claude)
    expect(wrapper.get('button.new-session').attributes('disabled')).toBeDefined()
    expect(wrapper.get('button.new-options').attributes('disabled')).toBeDefined()
    api.emit('app.claudeStatusChanged', { state: 'ok' })
    await flushPromises()
    expect(wrapper.find('.claude-pending').exists()).toBe(false)
    expect(wrapper.get('button.new-session').attributes('disabled')).toBeUndefined()
  })
})

describe('NewSessionCard: Schalter „Worktree“ (worktree-management/05)', () => {
  it('ohne Git aus mit dem Wort; mit Git umgelegt startet „Neue Session“ in einem neuen Worktree', async () => {
    const { wrapper, api } = mountCard({ state: 'ok' })
    useStartupStore().follow()
    await flushPromises()
    const toggle = wrapper.get('button.worktree-switch')
    expect(toggle.attributes('disabled')).toBeDefined()

    const worktrees = useWorktreesStore()
    worktrees.support = 'none'
    await flushPromises()
    expect(toggle.text()).toBe('Kein Git')

    worktrees.support = 'git'
    await flushPromises()
    expect(toggle.text()).toBe('Worktree')
    expect(toggle.attributes('aria-pressed')).toBe('false')
    await toggle.trigger('click')
    expect(toggle.attributes('aria-pressed')).toBe('true')

    api.newSession.worktreeForm.mockResolvedValue({
      base: 'main',
      bases: ['main'],
      dirty: false,
      short: 'ab12',
      names: { name: 'n', branch: 'minimap/n', path: '/r/n' }
    })
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: 'neu' })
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
    useWorkflowStore().config = { worktreeDefault: true } as never
    await flushPromises()
    expect(wrapper.get('button.worktree-switch').attributes('aria-pressed')).toBe('true')
  })

  it('in der Ansicht des Hauptordners ohne Schalter; „Neue Session“ startet dort, auch mit Voreinstellung (Q29)', async () => {
    const { wrapper, api } = mountCard({ state: 'ok' }, { worktree: 'none' })
    useStartupStore().follow()
    useWorktreesStore().support = 'git'
    useWorkflowStore().config = { worktreeDefault: true } as never
    await flushPromises()
    expect(wrapper.find('button.worktree-switch').exists()).toBe(false)
    api.newSession.start.mockResolvedValue({ ok: true, sessionId: 'neu' })
    await wrapper.get('button.new-session').trigger('click')
    await flushPromises()
    expect(api.newSession.worktreeForm).not.toHaveBeenCalled()
    expect(api.newSession.start).toHaveBeenCalledWith(
      expect.objectContaining({ request: expect.not.objectContaining({ worktree: expect.anything() }) })
    )
  })
})
