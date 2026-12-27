import { flushPromises } from '@vue/test-utils'
import * as v from 'valibot'
import { afterEach, expect, it, vi } from 'vitest'
import { mountWithApp } from '@tests/unit/mount'
import { conversation, storedConversation } from '@src/shared/contract/native'
import { nativeEvent } from '@src/shared/sessions/native-session'
import NativeChat from '@src/renderer/src/components/sessions/NativeChat.vue'

// Eine Ollama-Session im Chat (ollama-integration/08): Denkschritte eingeklappt als Überlegung (G20, Entscheidung
// 21.12.), Tokens und „lokal“ (G21).
const sessionId = '0b2bcfa8-161a-4896-ae95-df56a14b722f'
const config = { cwd: '/repo', model: 'qwen3:1.7b', effort: 'high', profile: 'read-only' }
const base = { sessionId, providerId: 'ollama', accountId: 'local', threadId: 'thread' }
const first = { sessionId, runId: 'one' }
// Ein Journal von vor dem 21.12.2026: Der Speicher liest `thinking-delta` als Überlegung und reicht sie so weiter.
const stored = v.parse(storedConversation, {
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

it('zeigt die Tokens des letzten Laufs mit „lokal“ und alte Denkschritte eingeklappt als Überlegung', async () => {
  const { wrapper, api } = await open()
  expect(wrapper.get('.session-words').text()).toBe('1.234 ein · 56 auslokal')
  // Ein gespeichertes `thinking-delta` hat keinen Zeitpunkt: Die Überlegung zeigt 0 s, ihr Text bleibt.
  const reasoning = wrapper.get<HTMLDetailsElement>('details.reasoning')
  expect(reasoning.element.open).toBe(false)
  expect(reasoning.get('summary').text()).toBe('Überlegt · 0 s')
  expect(reasoning.get('.thought').text()).toBe('Erst lesen.')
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

it('nimmt „Nur Chat“ aus der Laufkonfiguration der Session und fragt dafür keinen Server (G37)', async () => {
  const phi = { ...config, model: 'phi4-mini:3.8b', effort: null, abilities: { tools: false, thinking: false } }
  const ran = { runId: 'one', config: phi, result: { kind: 'completed' } }
  const free = v.parse(conversation, {
    snapshot: { ...base, sequence: 4, phase: 'free', lastRun: ran },
    history: [{ commandId: '1', prompt: 'Hallo', events: [] }]
  })
  const { wrapper, api } = await open(free)
  expect(wrapper.get('.session-words').text()).toContain('Nur Chat')
  expect(api.ollama.status).not.toHaveBeenCalled()
})

it('zeigt nach dem Neuladen des Fensters den laufenden Stream und hängt weitere Teile an (G30)', async () => {
  const running = v.parse(conversation, {
    snapshot: { ...base, sequence: 3, phase: 'active', runId: 'one', config, pending: [], lastRun: null },
    history: [
      {
        commandId: '1',
        prompt: 'Erzähl',
        events: [
          { ...first, kind: 'started', config, sequence: 1 },
          { ...first, kind: 'text-delta', text: 'Ein ', sequence: 2 },
          { ...first, kind: 'text-delta', text: 'Anfang', sequence: 3 }
        ]
      }
    ]
  })
  // Die neu geladene Seite holt den Snapshot wie beim ersten Öffnen.
  const { wrapper, api } = await open(running)
  expect(api.native.snapshot).toHaveBeenCalledWith(sessionId)
  expect(wrapper.text()).toContain('Ein Anfang')
  const delta = { ...first, kind: 'text-delta', text: ' geht weiter', sequence: 4 }
  api.emitFor('native.updated', sessionId, v.parse(nativeEvent, delta))
  await flushPromises()
  expect(wrapper.text()).toContain('Ein Anfang geht weiter')
})
