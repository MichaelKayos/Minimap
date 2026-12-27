/** Das Konto im Chat (mehrere-konten/19, 20): im Projekt ausgeschaltet oder jetzt anders angemeldet. */
import { flushPromises } from '@vue/test-utils'
import * as v from 'valibot'
import { afterEach, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { conversation } from '@src/shared/contract/native'
import { nativeEvent } from '@src/shared/sessions/native-session'
import { textMessage } from '@src/renderer/src/sessions/native-queue'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'
import { useNativeChatStore } from '@src/renderer/src/stores/native-chat'
import { useProviderSettingsStore } from '@src/renderer/src/stores/provider-settings'

const sessionId = '5c0b53c7-5b0f-4d0f-9d0a-6a4f0f6f2a11'
const config = { cwd: '/repo', model: 'm', effort: null, profile: 'read-only' }
const base = { sessionId, providerId: 'fake', accountId: 'a', threadId: 't', sequence: 0, lastRun: null, phase: 'free' }
const initial = v.parse(conversation, { snapshot: base, history: [] })
const running = v.parse(conversation, {
  snapshot: { ...base, phase: 'active', runId: 'run', config, pending: [], sequence: 2 },
  history: [
    { commandId: '1', prompt: 'Start', events: [{ sessionId, runId: 'run', kind: 'started', config, sequence: 1 }] }
  ]
})
const end = { sessionId, runId: 'run', kind: 'completed' }
let unmount: (() => void) | undefined
afterEach(() => unmount?.())

async function open(value = initial) {
  const models = [{ id: 'm', efforts: [], defaultEffort: null }]
  const offer = { version: '1', models, profiles: ['read-only'], features: { stream: 'confirmed' } }
  const start = vi.fn()
  const result = mountWithApp(NativeChat, {
    attach: true,
    props: { sessionId: value.snapshot.sessionId, title: 'Test' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({ value }),
        start,
        capabilities: vi.fn().mockResolvedValue({ value: offer })
      }
    }
  })
  unmount = () => result.wrapper.unmount()
  await flushPromises()
  return { ...result, start }
}

it('zeigt den Kontowechsel beim Fortsetzen und bewahrt den Verlauf', async () => {
  const ended = v.parse(conversation, { ...initial, snapshot: { ...base, phase: 'ended' } })
  const { wrapper, api } = await open(ended)
  api.native.resume.mockResolvedValue({ reason: 'wrong-account' })
  await wrapper.get('footer button').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('jetzt anders angemeldet')
  expect(api.native.acceptLogin).not.toHaveBeenCalled()

  // Erst der Klick nimmt die neue Anmeldung; auch er sendet nichts (mehrere-konten/20).
  api.native.acceptLogin.mockResolvedValue({ value: initial })
  const accept = wrapper.findAll('button').find((button) => button.text() === 'Mit neuer Anmeldung fortsetzen')!
  await accept.trigger('click')
  await flushPromises()
  expect(api.native.acceptLogin).toHaveBeenCalledExactlyOnceWith(ended.snapshot.sessionId)
  expect(wrapper.text()).not.toContain('jetzt anders angemeldet')
  expect(api.native.start).not.toHaveBeenCalled()
})
it('nennt das ausgeschaltete Konto und geht nach dem Einschalten von selbst weiter (mehrere-konten/19)', async () => {
  const claude = v.parse(conversation, { ...initial, snapshot: { ...base, providerId: 'claude' } })
  const { wrapper, api } = await open(claude)
  const ready = await api.native.capabilities('claude' as never)
  if ('reason' in ready) throw Error(ready.reason)
  const settings = useProviderSettingsStore()
  settings.current = { folderAccounts: [] } as never
  api.native.capabilities.mockResolvedValue({ reason: 'account-off' })
  const retry = () => wrapper.findAll('button').find((button) => button.text() === 'Erneut versuchen')
  api.native.start.mockResolvedValue({ reason: 'account-off' })
  await wrapper.get('textarea').setValue('Weiter')
  await wrapper.get('textarea').trigger('keydown', { key: 'Enter', ctrlKey: true })
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('Konto in diesem Projekt aus')
  expect(wrapper.get('textarea').element.value).toBe('Weiter')
  expect(retry()).toBeDefined()
  api.native.capabilities.mockResolvedValue(ready)
  settings.current = {} as never
  await flushPromises()
  expect(wrapper.find('[role=alert]').exists()).toBe(false)
})

it('nennt den Grund auch, wenn eine wartende Nachricht am geänderten Konto scheitert (mehrere-konten/20)', async () => {
  const { wrapper, start, api, pinia } = await open(running)
  start.mockResolvedValue({ reason: 'wrong-account' })
  const { queue } = useNativeChatStore(pinia).draftFor(running.snapshot.sessionId)
  queue.items.push({ ...textMessage('Danach', config as never), id: 'q1' })
  queue.waiting = 'run'
  api.emitFor('native.updated', sessionId, v.parse(nativeEvent, { ...end, sequence: 3 }))
  await vi.waitFor(() => expect(start).toHaveBeenCalledOnce())
  await flushPromises()
  expect(wrapper.text()).toContain('jetzt anders angemeldet')
  expect(wrapper.text()).toContain('Mit neuer Anmeldung fortsetzen')
})
