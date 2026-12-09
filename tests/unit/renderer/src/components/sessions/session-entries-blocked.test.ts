/**
 * Einstiege in eine Session, solange Claude Code nicht bereit ist (app-rahmen/32):
 * aus, mit dem Grund als Tooltip oder Hinweis. Die Karte „Neue Session“ testet
 * `NewSessionCard.test.ts`, die Sperre im Store `stores/startup.test.ts`.
 */
import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { session } from '../../../../builders'
import { mountWithApp } from '../../../../mount'
import type { ClaudeStatus } from '../../../../../../src/shared/claude-check'
import { de } from '../../../../../../src/shared/i18n/de'
import { useStartupStore } from '../../../../../../src/renderer/src/stores/startup'
import ResumeButton from '../../../../../../src/renderer/src/components/sessions/ResumeButton.vue'
import StartSessionToggle from '../../../../../../src/renderer/src/components/workflow/StartSessionToggle.vue'

const checking: ClaudeStatus = { state: 'checking' }

async function following(): Promise<void> {
  useStartupStore().follow()
  await flushPromises()
}

describe('Einstiege in eine Session ohne bereites Claude Code (app-rahmen/32)', () => {
  it('„Fortsetzen“ ist aus und sagt warum, bis Claude Code bereit ist', async () => {
    const { wrapper, api } = mountWithApp(ResumeButton, {
      props: { session: session({ id: 's1', location: 'nowhere' }) },
      api: { app: { claudeStatus: () => Promise.resolve(checking) } }
    })
    await following()
    const button = wrapper.get('button')
    expect(button.attributes('disabled')).toBeDefined()
    expect(button.attributes('title')).toBe(de.environment.background.claudePending)
    api.emit('app.claudeStatusChanged', { state: 'ok' })
    await flushPromises()
    expect(button.attributes('disabled')).toBeUndefined()
    expect(button.attributes('title')).toBeUndefined()
  })

  it('der Haken „Session starten“ ist aus und leer, mit dem Grund als Hinweis; die Wahl bleibt', async () => {
    const { wrapper, api } = mountWithApp(StartSessionToggle, {
      props: { modelValue: true, label: 'Session starten', hint: 'Danach startet eine Session.', hintId: 'h' },
      api: { app: { claudeStatus: () => Promise.resolve(checking) } }
    })
    await following()
    const box = wrapper.get<HTMLInputElement>('input')
    expect(box.element.disabled).toBe(true)
    expect(box.element.checked).toBe(false)
    expect(wrapper.get('small').text()).toBe(de.environment.background.claudePending)
    api.emit('app.claudeStatusChanged', { state: 'ok' })
    await flushPromises()
    expect(box.element.disabled).toBe(false)
    expect(box.element.checked).toBe(true)
    expect(wrapper.get('small').text()).toBe('Danach startet eine Session.')
  })
})
