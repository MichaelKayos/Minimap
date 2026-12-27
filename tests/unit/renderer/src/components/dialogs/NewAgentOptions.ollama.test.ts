import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { describe, expect, it, vi } from 'vitest'
import { gitActions } from '@src/shared/contract/git-actions'
import { conversation } from '@src/shared/contract/native'
import { ollama } from '@src/shared/contract/ollama'
import { settings as settingsContract } from '@src/shared/contract/settings'
import { targets } from '@src/shared/provider-settings'
import { settingDefaults } from '@src/shared/settings'
import type { NativeCapabilities } from '@src/shared/sessions/native-provider'
import type { OllamaStatus } from '@src/shared/sessions/ollama'
import { accountId } from '@src/shared/sessions/native-values'
import { useNativeStartStore } from '@src/renderer/src/stores/native-start'
import { useSettingsStore } from '@src/renderer/src/stores/settings'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import NewAgentOptions from '@src/renderer/src/components/dialogs/NewAgentOptions.vue'

const status: OllamaStatus = {
  availability: { state: 'ready', version: '0.13.0' },
  models: [
    { name: 'qwen3:1.7b', size: 1_400_000_000, tools: true, thinking: true, contextLength: 40960 },
    { name: 'gemma3:1b', size: 815_000_000, tools: false, thinking: false, contextLength: 32768 }
  ]
}
const capabilities: NativeCapabilities = {
  version: '0.13.0',
  models: [
    { id: 'qwen3:1.7b', efforts: ['high'], defaultEffort: null },
    { id: 'gemma3:1b', efforts: [], defaultEffort: null }
  ],
  profiles: ['read-only', 'approval'],
  features: { stream: 'confirmed', sandbox: 'confirmed', 'file-approval': 'confirmed' }
}
const local = parse(accountId, 'local')

function setup(answer: OllamaStatus = status, stored: Partial<ReturnType<typeof settingDefaults>> = {}) {
  const api = createFakeApi({
    native: {
      connection: async () =>
        answer.availability.state === 'ready'
          ? { state: 'ready', subscription: true, accountId: local }
          : { state: 'unavailable', subscription: false, reason: 'offline' },
      capabilities: async () => ({ value: capabilities }),
      folders: async () => ({ value: [{ key: 'root', path: '/a', busy: false }] })
    }
  })
  api.answer(ollama.status, () => answer)
  api.answer(settingsContract.all, () => ({ ...settingDefaults(), ...stored }))
  const mounted = mountWithApp(NewAgentOptions, { api, props: { instanceId: targets.ollama.instanceId } })
  useSettingsStore().follow()
  return mounted
}

describe('Neue Session › Ollama (ollama-integration/08)', () => {
  it('statt der allgemeinen Modellwahl das Modell mit Fähigkeit; die Vorgabe gilt', async () => {
    const { wrapper } = setup(status, { ollamaModel: 'gemma3:1b' })
    await flushPromises()
    expect(wrapper.findAll('select').filter((item) => item.classes('ollama-model'))).toHaveLength(1)
    expect(wrapper.get<HTMLSelectElement>('.ollama-model').element.value).toBe('gemma3:1b')
    expect(wrapper.get('.chat-only').text()).toBe('Nur Chat')
    expect(wrapper.find('.access').exists()).toBe(false)
    wrapper.unmount()
  })

  it('„Denken“ startet mit dem Aufwand high, aus ohne Aufwand (G20)', async () => {
    const { wrapper, pinia } = setup()
    await flushPromises()
    const actions = useNativeStartStore(pinia)
    const value = parse(conversation, {
      history: [],
      snapshot: {
        sessionId: '027b2e9a-bffc-4d8c-89e2-10665685212b',
        providerId: 'ollama',
        accountId: 'local',
        threadId: 'demo',
        phase: 'free',
        sequence: 0,
        lastRun: null
      }
    })
    vi.spyOn(actions, 'open').mockResolvedValue({ value })
    const start = vi.spyOn(actions, 'start').mockResolvedValue({ reason: 'busy' })
    await wrapper.get('.think input').setValue(true)
    await wrapper.vm.start('', 'Hallo')
    expect(start.mock.calls[0]?.[3]).toMatchObject({ model: 'qwen3:1.7b', effort: 'high' })
    await wrapper.get('.think input').setValue(false)
    await wrapper.vm.start('', 'Hallo')
    expect(start.mock.calls[1]?.[3]).toMatchObject({ model: 'qwen3:1.7b', effort: null })
    wrapper.unmount()
  })

  it('zeigt den Schalter „Denken“ nicht bei einem Modell, das immer denkt', async () => {
    const [model] = status.models
    const { wrapper } = setup({ ...status, models: [{ ...model!, thinksAlways: true }] })
    await flushPromises()
    expect(wrapper.get<HTMLSelectElement>('.ollama-model').element.value).toBe('qwen3:1.7b')
    expect(wrapper.find('.think').exists()).toBe(false)
    wrapper.unmount()
  })

  it('läuft nicht: Wort und Befehl statt Ordner und Modell, Start gesperrt; erneut prüfen fragt beides', async () => {
    const { wrapper, api } = setup({ availability: { state: 'not-running' }, models: [] })
    await flushPromises()
    expect(wrapper.get('[role=status] strong').text()).toBe('Läuft nicht')
    expect(wrapper.get('.ollama-command code').text()).toBe('ollama serve')
    expect(wrapper.find('[name=agent-folder]').exists()).toBe(false)
    expect(wrapper.vm.canStart).toBe(false)
    await wrapper.get('.recheck').trigger('click')
    await flushPromises()
    expect(api.ollama.status).toHaveBeenCalledTimes(2)
    expect(api.native.connection).toHaveBeenCalledTimes(2)
    wrapper.unmount()
  })
})

describe('Neue Session › Ollama bereit, der Ordner verweigert (ollama-integration/08)', () => {
  it('nennt den Grund als Wort mit „Erneut prüfen“, statt still zu sperren', async () => {
    const api = createFakeApi({
      native: {
        connection: async () => ({ state: 'ready', subscription: true, accountId: local }),
        capabilities: async () => ({ reason: 'permission-required' }),
        folders: async () => ({ value: [{ key: 'root', path: '/a', busy: false }] })
      }
    })
    api.answer(ollama.status, () => status)
    api.answer(settingsContract.all, () => settingDefaults())
    const { wrapper } = mountWithApp(NewAgentOptions, { api, props: { instanceId: targets.ollama.instanceId } })
    await flushPromises()
    expect(wrapper.find('.ollama-model').exists()).toBe(true)
    expect(wrapper.get('.access [role=status]').text()).toBe('Für diesen Ordner nicht freigegeben')
    expect(wrapper.vm.canStart).toBe(false)
    wrapper.unmount()
  })

  it('nennt Git als Ursache, wenn die Freigabe wegen eines zu alten Git verweigert', async () => {
    const api = createFakeApi({
      native: {
        connection: async () => ({ state: 'ready', subscription: true, accountId: local }),
        capabilities: async () => ({ reason: 'permission-required' }),
        folders: async () => ({ value: [{ key: 'root', path: '/a', busy: false }] })
      }
    })
    api.answer(ollama.status, () => status)
    api.answer(settingsContract.all, () => settingDefaults())
    api.answer(gitActions.requirement, () => ({
      installation: { state: 'too-old', file: '/usr/bin/git', version: '2.39.5' },
      repository: 'unchecked'
    }))
    const { wrapper } = mountWithApp(NewAgentOptions, { api, props: { instanceId: targets.ollama.instanceId } })
    await flushPromises()
    expect(wrapper.get('.access [role=status]').text()).toBe('Git zu alt · erforderlich ab 2.45')
    expect(wrapper.vm.canStart).toBe(false)
    wrapper.unmount()
  })
})
