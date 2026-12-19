import { flushPromises } from '@vue/test-utils'
import * as v from 'valibot'
import { afterEach, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { conversation } from '@src/shared/contract/native'
import { nativeEvent } from '@src/shared/sessions/native-session'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'

// Eine Ollama-Session im Chat (ollama-integration/08): Denkschritte eingeklappt (G20), Tokens und „lokal“ (G21).
const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const config = { cwd: '/repo', model: 'qwen3:1.7b', effort: 'high', profile: 'read-only' }
const base = { sessionId, providerId: 'ollama', accountId: 'local', threadId: 'thread' }
const first = { sessionId, runId: 'one' }
const stored = v.parse(conversation, {
  snapshot: {
    ...base,
    sequence: 5,
    phase: 'active',
    runId: 'two',
    config,
    pending: [],
    lastRun: { runId: 'one', config, result: { kind: 'completed' } }
  },
  history: [
    {
      commandId: '1',
      prompt: 'Lies die README',
      events: [
        { ...first, kind: 'started', config, sequence: 1 },
        { ...first, kind: 'thinking-delta', text: 'Erst lesen.', sequence: 2 },
        { ...first, kind: 'usage', inputTokens: 1234, outputTokens: 56, sequence: 3 },
        { ...first, kind: 'completed', sequence: 4 }
      ]
    },
    { commandId: '2', prompt: 'Weiter', events: [{ sessionId, runId: 'two', kind: 'started', config, sequence: 5 }] }
  ]
})
const mounts: { unmount(): void }[] = []
afterEach(() => {
  for (const mount of mounts.splice(0)) mount.unmount()
})

async function open(value = stored) {
  const result = mountWithApp(NativeChat, {
    attach: true,
    props: { sessionId: value.snapshot.sessionId, title: 'Ollama' },
    api: {
      native: {
        snapshot: vi.fn().mockResolvedValue({ value }),
        unsubscribe: vi.fn(),
        capabilities: vi.fn().mockResolvedValue({
          value: {
            models: [{ id: 'qwen3:1.7b', efforts: ['high'], defaultEffort: null }],
            profiles: ['read-only', 'approval'],
            features: { stream: 'confirmed', 'file-approval': 'confirmed' },
            version: '0.13.0'
          }
        })
      },
      ollama: {
        status: vi.fn().mockResolvedValue({
          availability: { state: 'ready', version: '0.13.0' },
          models: [
            { name: 'qwen3:1.7b', size: 1, tools: true, thinking: true, contextLength: null },
            { name: 'gemma3:1b', size: 1, tools: false, thinking: false, contextLength: null }
          ]
        })
      }
    }
  })
  mounts.push(result.wrapper)
  await flushPromises()
  return result
}

it('zeigt die Tokens des letzten Laufs mit „lokal“ und die Denkschritte eingeklappt', async () => {
  const { wrapper, api } = await open()
  expect(wrapper.get('.session-words').text()).toBe('1.234 ein · 56 auslokal')
  expect(wrapper.get('details.thinking summary').text()).toBe('Denken')
  const usage = { sessionId, runId: 'two', kind: 'usage', inputTokens: 2000, outputTokens: 7, sequence: 6 }
  api.emitFor('native.updated', sessionId, v.parse(nativeEvent, usage))
  await flushPromises()
  expect(wrapper.get('.session-words').text()).toBe('2.000 ein · 7 auslokal')
})

it('nennt „Nur Chat“ nach dem Modell der Session, nicht nach dem des Entwurfs (G6, G22)', async () => {
  const gemma = { ...config, model: 'gemma3:1b', effort: null }
  const ran = { runId: 'one', config: gemma, result: { kind: 'completed' } }
  const free = v.parse(conversation, {
    snapshot: { ...base, sequence: 4, phase: 'free', lastRun: ran },
    history: [{ commandId: '1', prompt: 'Hallo', events: [] }]
  })
  const { wrapper } = await open(free)
  expect(wrapper.get('.session-words').text()).toContain('Nur Chat')
})
