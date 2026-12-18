import { it, expect } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { native } from '@src/shared/contract/native'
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
    config: { cwd: 'C:/code', model: 'm', effort: null, profile, ...(profile === 'approval' ? { shell: true } : {}) },
    pending: [{ requestId: 'req', actionId: 'action', kind: 'command', subject: 'git status' }]
  })
  const view = mountWithApp(NativeDecision, { props: { snapshot } })
  view.api.answer(native.answer, () => ({ value: true }))
  return view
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
it('zeigt den vollständigen Änderungsvorschlag und schickt nur die gebundene Entscheidung', async () => {
  const { wrapper, api } = setup('approval')
  const previous = wrapper.props('snapshot')
  const preview = '- vorher\n+ nachher'
  await wrapper.setProps({
    snapshot: parse(nativeSnapshot, {
      ...previous,
      providerId: 'claude',
      pending: [
        {
          requestId: 'new',
          actionId: 'edit',
          kind: 'file',
          subject: 'demo.txt',
          change: { operation: 'replaceAll', preview }
        }
      ]
    })
  })
  expect(wrapper.text()).toContain('Alle Vorkommen ersetzen')
  expect(wrapper.get('.preview').text()).toBe(preview)
  await wrapper.get('button.primary').trigger('click')
  expect(api.native.answer).toHaveBeenCalledWith(
    expect.objectContaining({ requestId: 'new', subject: 'demo.txt', decision: 'approve' })
  )
  expect(JSON.stringify(api.native.answer.mock.calls)).not.toContain('nachher')
})
it('bietet im Leseprofil keine Ausführung an', () => {
  expect(setup('read-only').wrapper.find('button.primary').exists()).toBe(false)
})

it.each(['missing-folder', 'folder-busy'] as const)(
  'erlaubt nach verweigerter Ordnerprüfung (%s) das Ablehnen',
  async (reason) => {
    const { wrapper, api } = setup('approval')
    api.answer(native.answer, () => ({ reason }))
    await wrapper.get('button.primary').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=status]').text()).toContain('Arbeitsordner')
    expect(wrapper.get('button.primary').attributes()).not.toHaveProperty('disabled')
    await wrapper.get('button').trigger('click')
    expect(api.native.answer).toHaveBeenLastCalledWith(expect.objectContaining({ decision: 'deny', requestId: 'req' }))
  }
)

it.each(['busy', 'connection-lost'] as const)(
  'verhindert bei ungewissem Versand (%s) eine zweite Antwort',
  async (reason) => {
    const { wrapper, api } = setup('approval')
    api.answer(native.answer, () => ({ reason }))
    await wrapper.get('button.primary').trigger('click')
    await flushPromises()
    expect(wrapper.get('[role=status]').text()).toContain('nicht bestätigt')
    await wrapper.get('button').trigger('click')
    expect(api.native.answer).toHaveBeenCalledOnce()
  }
)

it('verhindert die automatische Wiederholung von Eingabe- und Leertaste', () => {
  const { wrapper } = setup('approval')
  const button = wrapper.get('button.primary')
  for (const key of ['Enter', ' ']) {
    const event = new KeyboardEvent('keydown', { bubbles: true, cancelable: true, repeat: true, key })
    button.element.dispatchEvent(event)
    expect(event.defaultPrevented).toBe(true)
  }
})
