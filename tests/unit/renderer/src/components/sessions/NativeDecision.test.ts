import { it, expect } from 'vitest'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import NativeDecision from '@src/renderer/src/components/sessions/NativeDecision.vue'

function setup(profile: string) {
  const snapshot = parse(nativeSnapshot, {
    phase: 'active',
    providerId: 'codex',
    sessionId: '75cc9116-cc41-48df-a12e-8daf5cd164a1',
    threadId: 'thread',
    accountId: 'user',
    sequence: 1,
    lastRun: null,
    runId: 'run',
    config: { cwd: 'C:/code', model: 'm', effort: null, profile },
    pending: [{ requestId: 'req', actionId: 'action', kind: 'command', subject: 'git status' }]
  })
  return mountWithApp(NativeDecision, {
    props: { snapshot },
    api: { native: { answer: async () => ({ value: true as const }) } }
  })
}
it('nennt Ordner und Aktion, schickt die gebundene Freigabe einmal', async () => {
  const { wrapper, api } = setup('approval')
  expect(wrapper.text()).toContain('C:/code')
  expect(wrapper.text()).toContain('git status')
  const button = wrapper.get('button.primary')
  await button.trigger('click')
  await button.trigger('click')
  expect(api.native.answer).toHaveBeenCalledOnce()
  expect(api.native.answer).toHaveBeenCalledWith(
    expect.objectContaining({
      requestId: 'req',
      actionId: 'action',
      runId: 'run',
      subject: 'git status',
      decision: 'approve'
    })
  )
})
it('bietet im Leseprofil keine Ausführung an', () => {
  expect(setup('read-only').wrapper.find('button.primary').exists()).toBe(false)
})

it('verhindert die automatische Wiederholung von Eingabe- und Leertaste', () => {
  const { wrapper } = setup('approval')
  const button = wrapper.get('button.primary')
  for (const key of ['Enter', ' ']) {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, repeat: true, key })
    button.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  }
})
