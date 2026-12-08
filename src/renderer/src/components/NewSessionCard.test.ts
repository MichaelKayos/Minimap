import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../tests/unit/mount'
import { de } from '../../../shared/i18n/de'
import { useStartupStore } from '../stores/startup'
import NewSessionCard from './NewSessionCard.vue'

const mountCard = () =>
  mountWithApp(NewSessionCard, {
    stubs: { TemplateSplitButton: true },
    api: {
      app: { claudeStatus: () => Promise.resolve({ state: 'failed', missing: 'fehlt', fix: { kind: 'install', command: 'x' }, details: '' }) },
      newSession: { choices: () => Promise.resolve({ folder: '' }) }
    }
  })

describe('NewSessionCard ohne Claude Code (app-rahmen/32)', () => {
  it('sagt, dass Claude Code nicht verfügbar ist, und öffnet beim Klick die Fehlerbehebung statt zu starten', async () => {
    const { wrapper, api } = mountCard()
    const startup = useStartupStore()
    startup.follow()
    await flushPromises()
    expect(wrapper.get('.new-card').classes()).toContain('unavailable')
    expect(wrapper.get('.claude-unavailable').text()).toBe(de.environment.background.claudeUnavailable)
    await wrapper.get('button.new-session').trigger('click')
    await flushPromises()
    expect(api.newSession.start).not.toHaveBeenCalled()
    expect(startup.troubleshooting).toBe(true)
  })
})
