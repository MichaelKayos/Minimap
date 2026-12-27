import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { absolutePath } from '@src/shared/brands'
import { clipboard } from '@src/shared/contract/clipboard'
import { ollama } from '@src/shared/contract/ollama'
import { settings as settingsContract } from '@src/shared/contract/settings'
import { settingDefaults } from '@src/shared/settings'
import type { OllamaModel, OllamaStatus } from '@src/shared/sessions/ollama'
import { mountWithApp } from '@tests/unit/mount'
import { createFakeApi } from '@tests/unit/fake-api'
import ProviderOllama from '@src/renderer/src/components/settings/ProviderOllama.vue'
import { useEnvironmentStore } from '@src/renderer/src/stores/environment'
import { useSettingsStore } from '@src/renderer/src/stores/settings'

const model = (name: string, tools: boolean): OllamaModel => ({
  name,
  size: 1_400_000_000,
  tools,
  thinking: false,
  contextLength: 40960
})
const ready: OllamaStatus = {
  availability: { state: 'ready', version: '0.13.0' },
  models: [model('qwen3:1.7b', true), model('gemma3:1b', false)]
}

async function entry(
  status: OllamaStatus = ready,
  options: { folder?: string; stored?: Partial<ReturnType<typeof settingDefaults>>; language?: 'de' | 'en' } = {}
) {
  const api = createFakeApi()
  api.answer(ollama.status, () => status)
  api.answer(settingsContract.all, () => ({ ...settingDefaults(), ...options.stored }))
  const mounted = mountWithApp(ProviderOllama, { api, language: options.language ?? 'de' })
  if (options.folder) useEnvironmentStore().environment = { name: 'demo', path: absolutePath(options.folder) }
  useSettingsStore().follow()
  await flushPromises()
  return { ...mounted, status: () => mounted.wrapper.get('[data-setting="ollama-state"] [role=status]').text() }
}

describe('Einstellungen › Anbieter › Ollama in Zeilen (ollama-integration/09, G23)', () => {
  it('zeigt den Zustand als Wort mit Version und die Modelle mit Fähigkeit', async () => {
    const { wrapper, status } = await entry()
    expect(status()).toBe('Bereit · Version 0.13.0')
    const options = wrapper.findAll('.model-global option').map((option) => option.text())
    expect(options).toEqual(['Keine Vorgabe', 'qwen3:1.7b — Werkzeuge', 'gemma3:1b — Nur Chat'])
    const contexts = wrapper.findAll('[data-setting^="ollama-context-"] .settings-row-label > span')
    expect(contexts.map((label) => label.text())).toEqual([
      'Kontext für qwen3:1.7b · Werkzeuge',
      'Kontext für gemma3:1b · Nur Chat'
    ])
  })

  it.each([
    ['not-running', 'Läuft nicht', 'ollama serve'],
    ['not-installed', 'Nicht installiert', undefined]
  ] as const)('ohne Server (%s) ein Wort ohne Version und ohne Kontextliste', async (state, word, command) => {
    const { wrapper, status } = await entry({ availability: { state }, models: [] })
    expect(status()).toBe(word)
    expect(wrapper.find('[data-setting="ollama-contexts"]').exists()).toBe(false)
    const code = wrapper.find('[data-setting="ollama-state"] .ollama-command code')
    expect(code.exists() ? code.text() : undefined).toBe(command)
  })

  it('sagt „Modelle nicht lesbar“ statt „Bereit“, wenn nur die Liste scheitert', async () => {
    const unreadable: OllamaStatus = { ...ready, models: [], modelsReason: 'unreadable' }
    expect((await entry(unreadable)).status()).toBe('Modelle nicht lesbar · Version 0.13.0')
    expect((await entry(unreadable, { language: 'en' })).status()).toBe('Models unreadable · Version 0.13.0')
  })

  it('kopiert den Befehl zum Starten, wenn Ollama nicht läuft', async () => {
    const { wrapper, api } = await entry({ availability: { state: 'not-running' }, models: [] })
    api.answer(clipboard.writeText, () => ({ ok: true }))
    await wrapper.get('.ollama-command .copy').trigger('click')
    await flushPromises()
    expect(api.clipboard.writeText).toHaveBeenCalledWith('ollama serve')
    expect(wrapper.get('.ollama-command .copy').text()).toBe('Kopiert')
  })

  it('Englisch aus dem Katalog', async () => {
    const { wrapper, status } = await entry(ready, { language: 'en' })
    expect(status()).toBe('Ready · Version 0.13.0')
    expect(wrapper.get('.recheck').text()).toBe('Check again')
    expect(wrapper.findAll('.model-global option')[2]?.text()).toBe('gemma3:1b — Chat only')
  })

  it('der Port gilt für alle Ordner, nur gültig, und prüft danach neu', async () => {
    const { wrapper, api } = await entry()
    const row = wrapper.get('[data-setting="ollama-port"]')
    expect(row.get('.settings-row-scope').text()).toBe('Alle Ordner')
    const port = row.get('input')
    expect((port.element as HTMLInputElement).value).toBe('11434')
    await port.setValue('70000')
    expect(api.settings.set).not.toHaveBeenCalled()
    expect(port.attributes('aria-invalid')).toBe('true')
    expect(row.get('.state.error').text()).toBe('1 bis 65535')
    await port.setValue('11500')
    await flushPromises()
    expect(api.settings.set).toHaveBeenCalledExactlyOnceWith({ key: 'ollamaPort', value: 11500 })
    expect(api.ollama.status).toHaveBeenCalledTimes(2)
  })

  it('das Standardmodell für alle Ordner und für diesen Ordner; „Globale Vorgabe“ nimmt die Wahl des Ordners zurück', async () => {
    const stored = { ollamaModel: 'qwen3:1.7b', ollamaFolderModels: { '/anderer': 'gemma3:1b' } }
    const { wrapper, api } = await entry(ready, { folder: '/demo', stored })
    const scopes = ['ollama-model', 'ollama-folder-model'].map((setting) =>
      wrapper.get(`[data-setting="${setting}"] .settings-row-scope`).text()
    )
    expect(scopes).toEqual(['Alle Ordner', 'Dieser Ordner'])
    expect((wrapper.get('.model-global').element as HTMLSelectElement).value).toBe('qwen3:1.7b')
    await wrapper.get('.model-folder').setValue('gemma3:1b')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'ollamaFolderModels',
      value: { '/anderer': 'gemma3:1b', '/demo': 'gemma3:1b' }
    })
    await wrapper.get('.model-folder').setValue('')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ollamaFolderModels', value: { '/anderer': 'gemma3:1b' } })
    await wrapper.get('.model-global').setValue('')
    expect(api.settings.set).toHaveBeenLastCalledWith({ key: 'ollamaModel', value: null })
  })

  it('ohne geöffneten Ordner nur die Wahl für alle Ordner; ein gewähltes, fehlendes Modell bleibt sichtbar', async () => {
    const { wrapper } = await entry(
      { availability: { state: 'not-running' }, models: [] },
      {
        stored: { ollamaModel: 'alt:7b' }
      }
    )
    expect(wrapper.find('.model-folder').exists()).toBe(false)
    expect(wrapper.findAll('.model-global option').map((option) => option.text())).toEqual(['Keine Vorgabe', 'alt:7b'])
  })

  it('Kontext je Modell für alle Ordner: 8192 ohne Einstellung, ein ungültiger Wert nennt den Bereich und schreibt nichts', async () => {
    const { wrapper, api } = await entry(ready, { stored: { ollamaContexts: { 'gemma3:1b': 4096 } } })
    expect(wrapper.get('[data-setting="ollama-contexts"]').text()).toBe('Kontext je ModellAlle Ordner')
    const input = (model: string) => wrapper.get<HTMLInputElement>(`[data-setting="ollama-context-${model}"] input`)
    expect(input('qwen3:1.7b').element.value).toBe('8192')
    expect(input('gemma3:1b').element.value).toBe('4096')
    await input('qwen3:1.7b').setValue('16384')
    expect(api.settings.set).toHaveBeenLastCalledWith({
      key: 'ollamaContexts',
      value: { 'gemma3:1b': 4096, 'qwen3:1.7b': 16384 }
    })
    api.settings.set.mockClear()
    await input('gemma3:1b').setValue('100')
    expect(api.settings.set).not.toHaveBeenCalled()
    expect(input('gemma3:1b').attributes('aria-invalid')).toBe('true')
  })
})
