import { flushPromises } from '@vue/test-utils'
import * as v from 'valibot'
import { afterEach, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { conversation } from '@src/shared/contract/native'
import { nativeEvent } from '@src/shared/sessions/native-session'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'

// Die Erlaubnis „Für diese Session erlauben“ als Wort unter dem Eingabefeld (G15).
const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const config = { cwd: '/repo', model: 'm', effort: null, profile: 'approval' }
const base = { sessionId, providerId: 'fake', accountId: 'local', threadId: 'thread', lastRun: null }
const run = { sessionId, runId: 'run' }
const request = { requestId: 'edit', actionId: 'edit', kind: 'file', subject: 'src/a.ts' }
const waiting = v.parse(conversation, {
  snapshot: { ...base, sequence: 2, phase: 'active', runId: 'run', config, pending: [request] },
  history: [
    {
      commandId: '1',
      prompt: 'Start',
      events: [
        { ...run, kind: 'started', config, sequence: 1 },
        { ...run, kind: 'requested', request, sequence: 2 }
      ]
    }
  ]
})
const mounts: { unmount(): void }[] = []
afterEach(() => {
  for (const mount of mounts.splice(0)) mount.unmount()
})

async function open(value: object, language: 'de' | 'en' = 'de') {
  const result = mountWithApp(NativeChat, {
    language,
    attach: true,
    props: { sessionId: waiting.snapshot.sessionId, title: 'Test' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({ value }),
        unsubscribe: vi.fn(),
        capabilities: vi.fn().mockResolvedValue({
          value: {
            models: [{ id: 'm', efforts: [], defaultEffort: null }],
            profiles: ['read-only', 'approval'],
            features: { stream: 'confirmed', 'file-approval': 'confirmed' },
            version: '1'
          }
        })
      }
    }
  })
  mounts.push(result.wrapper)
  await flushPromises()
  return result
}
const words = (wrapper: Awaited<ReturnType<typeof open>>['wrapper']) => wrapper.find('.session-words')

it('zeigt die Erlaubnis aus dem Hauptprozess, nicht aus dem gespeicherten Verlauf', async () => {
  const stored = { ...waiting, history: [] }
  expect(words((await open(stored)).wrapper).exists()).toBe(false)
  const { wrapper } = await open({ ...stored, grants: [{ kind: 'file' }] }, 'en')
  expect(words(wrapper).text()).toBe('Edits allowed')
})

it('zeigt nach bestätigter Erlaubnis „Bearbeiten erlaubt“ und im Verlauf „Für diese Session erlaubt“', async () => {
  const { wrapper, api } = await open(waiting)
  expect(words(wrapper).exists()).toBe(false)
  const resolved = { ...run, kind: 'resolved', decision: 'approve-session', requestId: 'edit', actionId: 'edit' }
  api.emitFor('native.updated', sessionId, v.parse(nativeEvent, { ...resolved, sequence: 3 }))
  await flushPromises()
  expect(words(wrapper).text()).toBe('Bearbeiten erlaubt')
  expect(wrapper.text()).toContain('Für diese Session erlaubt')
  expect(wrapper.text()).not.toContain('Einmal erlaubt')
  api.emitFor('native.updated', sessionId, v.parse(nativeEvent, { ...run, kind: 'completed', sequence: 4 }))
  await flushPromises()
  expect(words(wrapper).text()).toBe('Bearbeiten erlaubt')
  api.emitFor('native.updated', sessionId, v.parse(nativeEvent, { sessionId, kind: 'closed', sequence: 5 }))
  await flushPromises()
  expect(words(wrapper).exists()).toBe(false)
})

it('erlaubt alles aus der Anfrage, zeigt es und fragt auf Klick wieder', async () => {
  const { wrapper, api } = await open(waiting)
  const allowAll = vi.fn().mockResolvedValue({ value: true })
  Object.assign(api.native, { allowAll })
  const press = async (label: string) => {
    await wrapper
      .findAll('button')
      .find((button) => button.text() === label)!
      .trigger('click')
    await flushPromises()
  }
  await wrapper.get('button[aria-label="Weitere Freigaben"]').trigger('click')
  const items = [...document.querySelectorAll<HTMLElement>('[role=menuitem]')]
  items.find((item) => item.textContent?.trim() === 'Alles erlauben')!.click()
  await flushPromises()
  expect(allowAll).toHaveBeenLastCalledWith({ sessionId, on: true })
  Object.assign(api.native, {
    snapshot: vi.fn().mockResolvedValue({ value: { ...waiting, grants: [{ kind: 'all' }] } })
  })
  api.emitFor('native.resynced', sessionId, waiting.snapshot)
  await flushPromises()
  expect(words(wrapper).text()).toContain('Alles erlaubt')
  await press('Wieder fragen')
  expect(allowAll).toHaveBeenLastCalledWith({ sessionId, on: false })
})
