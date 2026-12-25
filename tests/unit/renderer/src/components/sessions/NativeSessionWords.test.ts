import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { ollama } from '@src/shared/contract/ollama'
import type { OllamaStatus } from '@src/shared/sessions/ollama'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import NativeSessionWords from '@src/renderer/src/components/sessions/NativeSessionWords.vue'

const status: OllamaStatus = {
  availability: { state: 'ready', version: '0.13.0' },
  models: [
    { name: 'qwen3:1.7b', size: 1, tools: true, thinking: true, contextLength: null },
    { name: 'gemma3:1b', size: 1, tools: false, thinking: false, contextLength: null }
  ]
}

async function words(props: Record<string, unknown>, language: 'de' | 'en' = 'de', reply = status) {
  const api = createFakeApi()
  api.answer(ollama.status, () => reply)
  const { wrapper } = mountWithApp(NativeSessionWords, { api, language, props: { grants: [], ...props } })
  await flushPromises()
  return { api, text: () => wrapper.findAll('.session-words span').map((span) => span.text()) }
}

describe('Wörter der Session unter dem Eingabefeld (ollama-integration/08)', () => {
  it('Ollama: Tokens des letzten Laufs und „lokal“ statt Kosten (G21)', async () => {
    const { text } = await words({
      providerId: 'ollama',
      model: 'qwen3:1.7b',
      tokens: { inputTokens: 1234, outputTokens: 56 },
      grants: [{ kind: 'file' }]
    })
    expect(text()).toEqual(['Bearbeiten erlaubt', '1.234 ein · 56 aus', 'lokal'])
  })

  it('„Nur Chat“ beim Modell ohne Werkzeuge, vor dem ersten Lauf ohne Tokens (G6)', async () => {
    const { text } = await words({ providerId: 'ollama', model: 'gemma3:1b' })
    expect(text()).toEqual(['Nur Chat', 'lokal'])
  })

  it('„Cloud“ statt „lokal“: aus der Laufkonfiguration, vom Server oder am Namen (agent-inbox/61)', async () => {
    const fromRun = await words({ providerId: 'ollama', model: 'meins', tools: true, cloud: true })
    expect(fromRun.text()).toEqual(['Cloud'])
    const named = await words({ providerId: 'ollama', model: 'gpt-oss:120b-cloud', tools: true })
    expect(named.text()).toEqual(['Cloud'])
    const told = { ...status, models: [{ ...status.models[0]!, name: 'kopie', cloud: true as const }] }
    expect((await words({ providerId: 'ollama', model: 'kopie' }, 'de', told)).text()).toEqual(['Cloud'])
  })

  it('andere Anbieter fragen Ollama nicht und zeigen nur die Erlaubnis', async () => {
    const { text, api } = await words({ providerId: 'codex', model: 'gpt', grants: [{ kind: 'file' }] })
    expect(text()).toEqual(['Bearbeiten erlaubt'])
    expect(api.ollama.status).not.toHaveBeenCalled()
  })

  it('nennt jedes für die Session erlaubte Werkzeug mit Namen (ollama-integration/11)', async () => {
    const grants = [{ kind: 'file' }, { kind: 'tool', name: 'docs__search' }, { kind: 'tool', name: 'report_result' }]
    const { text } = await words({ providerId: 'codex', model: 'gpt', grants })
    expect(text()).toEqual(['Bearbeiten erlaubt', 'docs__search erlaubt', 'report_result erlaubt'])
    const english = await words({ providerId: 'codex', model: 'gpt', grants: grants.slice(1, 2) }, 'en')
    expect(english.text()).toEqual(['docs__search allowed'])
  })

  it('Englisch aus dem Katalog', async () => {
    const { text } = await words(
      { providerId: 'ollama', model: 'gemma3:1b', tokens: { inputTokens: 1234, outputTokens: 5 } },
      'en'
    )
    expect(text()).toEqual(['Chat only', '1,234 in · 5 out', 'local'])
  })

  it('liest „Nur Chat“ aus der Laufkonfiguration, ohne Ollama zu fragen (G37)', async () => {
    const { text, api } = await words({ providerId: 'ollama', model: 'phi4-mini:3.8b', tools: false })
    expect(text()).toEqual(['Nur Chat', 'lokal'])
    expect(api.ollama.status).not.toHaveBeenCalled()
  })

  it('die Laufkonfiguration geht dem Wissen des Fensters vor (G37)', async () => {
    await words({ providerId: 'ollama', model: 'gemma3:1b' })
    const { text } = await words({ providerId: 'ollama', model: 'gemma3:1b', tools: true })
    expect(text()).toEqual(['lokal'])
  })

  it('behält „Nur Chat“, wenn Ollama danach keine Modelle mehr nennt, und fragt ein bekanntes Modell nicht erneut', async () => {
    await words({ providerId: 'ollama', model: 'gemma3:1b' })
    const stopped: OllamaStatus = { availability: { state: 'not-running' }, models: [] }
    const { text, api } = await words({ providerId: 'ollama', model: 'gemma3:1b' }, 'de', stopped)
    expect(text()).toEqual(['Nur Chat', 'lokal'])
    expect(api.ollama.status).not.toHaveBeenCalled()
  })
})
