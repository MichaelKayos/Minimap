import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { defineComponent, h, ref } from 'vue'
import { clipboard } from '@src/shared/contract/clipboard'
import { OLLAMA_DOWNLOAD_URL, type OllamaModel, type OllamaStatus } from '@src/shared/sessions/ollama'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import OllamaStartOptions from '@src/renderer/src/components/dialogs/OllamaStartOptions.vue'

const model = (name: string, tools: boolean, thinking = false): OllamaModel => ({
  name,
  size: 1_400_000_000,
  tools,
  thinking,
  contextLength: 40960
})
const installed = [model('qwen3:1.7b', true, true), model('llama3.2:1b', true), model('gemma3:1b', false)]
const ready = (models: OllamaModel[] = installed): OllamaStatus => ({
  availability: { state: 'ready', version: '0.13.0' },
  models
})

/** Ein Elternteil mit v-model, wie im Dialog. */
function options(status: OllamaStatus, preferred: string | null = null, language: 'de' | 'en' = 'de') {
  const api = createFakeApi()
  api.answer(clipboard.writeText, () => ({ ok: true }))
  const model = ref('')
  const think = ref(false)
  const Host = defineComponent(
    () => () =>
      h(OllamaStartOptions, {
        status,
        preferred,
        locked: false,
        model: model.value,
        think: think.value,
        'onUpdate:model': (value: string) => (model.value = value),
        'onUpdate:think': (value: boolean) => (think.value = value)
      })
  )
  return { ...mountWithApp(Host, { api, language }), model, think }
}

describe('Ollama im Dialog „Neue Session“ (ollama-integration/08)', () => {
  it.each([
    [{ availability: { state: 'not-installed' }, models: [] } as OllamaStatus, 'Nicht installiert', undefined],
    [{ availability: { state: 'not-running' }, models: [] } as OllamaStatus, 'Läuft nicht', 'ollama serve'],
    [ready([]), 'Keine Modelle', 'ollama pull qwen3:1.7b'],
    [ready([model('gemma3:1b', false)]), 'Kein Modell mit Werkzeugen', 'ollama pull qwen3:1.7b']
  ] as const)('nennt den Zustand als Wort mit dem Befehl zum Kopieren (G19)', async (status, word, command) => {
    const { wrapper } = options(status)
    await flushPromises()
    expect(wrapper.get('[role=status] strong').text()).toBe(word)
    expect(wrapper.find('.ollama-command code').exists() && wrapper.get('.ollama-command code').text()).toBe(
      command ?? false
    )
    expect(wrapper.find('.download').exists()).toBe(status.availability.state === 'not-installed')
  })

  it('öffnet den Download unter fester Adresse, das Wort kommt aus dem Katalog', async () => {
    const { wrapper, api } = options({ availability: { state: 'not-installed' }, models: [] }, null, 'en')
    await flushPromises()
    expect(wrapper.get('.download').text()).toBe('ollama.com/download')
    await wrapper.get('.download').trigger('click')
    expect(api.app.openExternal).toHaveBeenCalledExactlyOnceWith({ url: OLLAMA_DOWNLOAD_URL })
    expect(OLLAMA_DOWNLOAD_URL).toBe('https://ollama.com/download')
  })

  it('kopiert den Befehl und sagt es als Wort', async () => {
    const { wrapper, api } = options(ready([]))
    await wrapper.get('.copy').trigger('click')
    await flushPromises()
    expect(api.clipboard.writeText).toHaveBeenCalledExactlyOnceWith('ollama pull qwen3:1.7b')
    expect(wrapper.get('.copy').text()).toBe('Kopiert')
  })

  it('bereit ohne Zustandszeile; Modelle mit Fähigkeit als Wort, Vorgabe des Ordners gewählt', async () => {
    const { wrapper, model } = options(ready(), 'llama3.2:1b')
    await flushPromises()
    expect(wrapper.find('[role=status]').exists()).toBe(false)
    expect(wrapper.findAll('option').map((option) => option.text())).toEqual([
      'qwen3:1.7b — Werkzeuge',
      'llama3.2:1b — Werkzeuge',
      'gemma3:1b — Nur Chat'
    ])
    expect(model.value).toBe('llama3.2:1b')
    expect(wrapper.get('.model-facts').text()).toContain('Kontext 8.192')
  })

  it('„Denken“ nur bei Modellen mit thinking, aus als Vorgabe; „Nur Chat“ beim Modell ohne Werkzeuge', async () => {
    const { wrapper, think } = options(ready())
    await flushPromises()
    const box = wrapper.get<HTMLInputElement>('.think input')
    expect(box.element.checked).toBe(false)
    await box.setValue(true)
    expect(think.value).toBe(true)
    await wrapper.get('select').setValue('gemma3:1b')
    await flushPromises()
    expect(wrapper.find('.think').exists()).toBe(false)
    expect(think.value).toBe(false)
    expect(wrapper.get('.chat-only').text()).toBe('Nur Chat')
  })

  it('nennt ein Modell der Cloud und wählt es nicht vor', async () => {
    const { wrapper, model: chosen } = options(ready([{ ...model('gpt-oss:120b-cloud', true), cloud: true }]))
    await flushPromises()
    expect(chosen.value).toBe('')
    expect(wrapper.findAll('option').at(-1)!.text()).toBe('gpt-oss:120b-cloud — Werkzeuge · Cloud')
    await wrapper.get('select').setValue('gpt-oss:120b-cloud')
    await flushPromises()
    expect(wrapper.get('.model-facts').text()).toContain('Cloud')
  })

  it('Englisch aus dem Katalog', async () => {
    const { wrapper } = options(ready([model('gemma3:1b', false)]), null, 'en')
    await flushPromises()
    expect(wrapper.get('[role=status] strong').text()).toBe('No model with tools')
    expect(wrapper.get('.copy').text()).toBe('Copy')
    expect(wrapper.get('.recheck').text()).toBe('Check again')
  })
})
