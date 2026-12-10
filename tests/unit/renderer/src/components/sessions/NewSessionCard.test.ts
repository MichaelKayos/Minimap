import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { ClaudeStatus } from '../../../../../../src/shared/claude-check'
import { de } from '../../../../../../src/shared/i18n/de'
import { useShellsStore } from '../../../../../../src/renderer/src/stores/shells'
import { useStartupStore } from '../../../../../../src/renderer/src/stores/startup'
import { useViewStore } from '../../../../../../src/renderer/src/stores/view'
import NewSessionCard from '../../../../../../src/renderer/src/components/sessions/NewSessionCard.vue'

const failed: ClaudeStatus = { state: 'failed', missing: 'fehlt', fix: { kind: 'install', command: 'x' }, details: '' }

const mountCard = (status: ClaudeStatus = failed) =>
  mountWithApp(NewSessionCard, {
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
    expect(wrapper.get('.new-card').classes()).toContain('unavailable')
    expect(wrapper.get('.claude-unavailable').text()).toBe(de.environment.background.claudeUnavailable)
    const button = wrapper.get('button.new-session')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.attributes('title')).toBe(de.environment.background.claudeUnavailable)
    expect(wrapper.get('button.new-options').attributes('disabled')).toBeDefined()
    await button.trigger('click')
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
