import { it, expect, vi } from 'vitest'
import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { mountWithApp } from '@tests/unit/mount'
import { nativeSnapshot } from '@src/shared/sessions/native-session'
import { useTerminalsStore } from '@src/renderer/src/stores/terminals'
import NativeFork from '@src/renderer/src/components/sessions/NativeFork.vue'

const snapshot = parse(nativeSnapshot, {
  sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
  providerId: 'fake',
  accountId: 'user',
  threadId: 'demo',
  phase: 'free',
  sequence: 5,
  lastRun: null
})
async function setup() {
  const fork = vi.fn().mockResolvedValue({ value: { snapshot: { ...snapshot, sessionId: 'branch' } } })
  const changeFile = vi.fn().mockResolvedValue({ value: true })
  const changes = vi.fn().mockResolvedValue({
    value: {
      files: [
        { entry: 'a.ts', version: 'a1', actions: ['revert'] },
        { entry: 'other.ts', version: 'b1', actions: [] }
      ]
    }
  })
  const overview = vi.fn().mockResolvedValue({ sessions: [{ id: 'branch', kind: 'native' }] })
  const { wrapper } = mountWithApp(NativeFork, {
    props: {
      snapshot,
      commandId: 'two',
      title: 'Test',
      texts: new Map([
        ['uone', 'Erste Frage'],
        ['a1', 'Antwort'],
        ['utwo', 'Zweite Frage'],
        ['a3', 'Später']
      ]),
      rows: [
        { kind: 'user', id: 'uone' },
        { kind: 'assistant', id: 'a1' },
        { kind: 'user', id: 'utwo' },
        { kind: 'assistant', id: 'a3' }
      ]
    },
    api: { native: { changes, changeFile, fork, overview } },
    attach: true
  })
  const show = vi.spyOn(useTerminalsStore(), 'openSession').mockResolvedValue()
  await flushPromises()
  return { wrapper, fork, changeFile, show }
}
it('öffnet eine neue Session ohne spätere Antworten und ohne ungefragtes Zurücksetzen', async () => {
  const { wrapper, fork, changeFile, show } = await setup()
  const draft = wrapper.get('textarea')
  expect(draft.element.value).toContain('Erste Frage')
  expect(draft.element.value).toContain('Zweite Frage')
  expect(draft.element.value).not.toContain('Später')
  expect(wrapper.text()).not.toContain('other.ts')
  await draft.setValue('Geänderter Entwurf')
  await wrapper.get('.primary').trigger('click')
  await flushPromises()
  expect(fork).toHaveBeenCalledWith(
    expect.objectContaining({ text: 'Geänderter Entwurf', sequence: 5, commandId: 'two' })
  )
  expect(changeFile).not.toHaveBeenCalled()
  expect(show).toHaveBeenCalledWith(expect.objectContaining({ id: 'branch' }))
  wrapper.unmount()
})
it('stellt ausgewählte Dateien auch ohne Abzweigung wieder her und meldet veraltete Stände', async () => {
  const { wrapper, fork, changeFile } = await setup()
  const boxes = wrapper.findAll('input')
  await boxes[0]!.setValue(false)
  expect(wrapper.get('.primary').attributes('disabled')).toBeDefined()
  await boxes[1]!.setValue(true)
  changeFile.mockResolvedValueOnce({ reason: 'invalid-input' })
  await wrapper.get('.primary').trigger('click')
  await flushPromises()
  expect(changeFile).toHaveBeenCalledWith(
    expect.objectContaining({ since: true, version: 'a1', entry: 'a.ts', action: 'revert' })
  )
  expect(fork).not.toHaveBeenCalled()
  expect(wrapper.get('[role=alert]').text()).toContain('Angehalten')
  wrapper.unmount()
})
it('verhindert das Wiederherstellen bei inzwischen verändertem Gespräch', async () => {
  const { wrapper, fork } = await setup()
  await wrapper.setProps({ snapshot: { ...snapshot, sequence: 6 } })
  expect(wrapper.get('.primary').attributes('disabled')).toBeDefined()
  expect(fork).not.toHaveBeenCalled()
  wrapper.unmount()
})
