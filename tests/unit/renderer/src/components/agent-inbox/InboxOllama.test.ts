/** Ollama im Profil eines Agenten (agent-inbox/61): ein lokales Modell mit Werkzeugen, kein `full`, Gründe als Wörter. */
import { flushPromises, type VueWrapper } from '@vue/test-utils'
import { afterEach, expect, it, vi } from 'vitest'
import type { OllamaStatus } from '@src/shared/sessions/ollama'
import InboxProfileDialogs from '@src/renderer/src/components/agent-inbox/InboxProfileDialogs.vue'
import { mountWithApp } from '@tests/unit/mount'

let mounted: VueWrapper | undefined
afterEach(() => {
  mounted?.unmount()
  mounted = undefined
})

const model = (name: string, tools: boolean) => ({ name, size: 1, contextLength: null, tools, thinking: false })
const ready = { availability: { state: 'ready', version: '0.40.25' } } as const

async function open(status: OllamaStatus) {
  const saveProfile = vi.fn().mockResolvedValue({ ok: true, id: 'bau' })
  const { wrapper } = mountWithApp(InboxProfileDialogs, {
    props: { initial: 'new' },
    api: {
      inbox: {
        saveProfile,
        previewProfile: vi.fn().mockResolvedValue({ ok: true, id: 'bau', markdown: '---' })
      },
      ollama: { status: vi.fn().mockResolvedValue(status) }
    },
    language: 'de'
  })
  mounted = wrapper
  await wrapper.get('[name=agent-name]').setValue('Bau')
  await wrapper.get('[name=agent-provider]').setValue('ollama')
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  return { wrapper, saveProfile }
}

it('bietet nur Modelle mit Werkzeugen und kein „eigene Einstellungen“ an', async () => {
  const { wrapper, saveProfile } = await open({
    ...ready,
    models: [model('gemma3:1b', false), model('qwen3:1.7b', true)]
  })
  const options = wrapper.findAll('[name=local-model] option').map((option) => option.attributes('value'))
  // Vorgewählt ist nichts: Der Nutzer wählt selbst.
  expect(options).toEqual(['', 'qwen3:1.7b'])
  expect((wrapper.get('[name=local-model]').element as HTMLSelectElement).value).toBe('')
  await wrapper.get('[name=local-model]').setValue('qwen3:1.7b')
  expect(wrapper.find('[name=inbox-capability][value=workspace]').exists()).toBe(true)
  expect(wrapper.find('[name=inbox-capability][value=full]').exists()).toBe(false)
  await wrapper.get('form').trigger('submit')
  await flushPromises()
  expect(saveProfile).toHaveBeenCalledWith(
    expect.objectContaining({ fields: expect.objectContaining({ provider: 'ollama', model: 'qwen3:1.7b' }) })
  )
})

it('nennt ein fehlendes Ollama beim Namen', async () => {
  const { wrapper } = await open({ availability: { state: 'not-installed' }, models: [] })
  expect(wrapper.find('.ollama-state').text()).toContain('Nicht installiert')
  expect(wrapper.find('[name=local-model]').exists()).toBe(false)
})

it('nennt ein Modell der Cloud beim Namen und wählt es nie selbst', async () => {
  const { wrapper } = await open({ ...ready, models: [{ ...model('meins', true), cloud: true }] })
  expect(wrapper.findAll('[name=local-model] option').at(-1)!.text()).toBe('meins · Cloud')
  expect(wrapper.get('[data-provider-limits]').text()).toBe('Ohne PDF · Lange Gespräche: Neubeginn')
  await wrapper.get('[name=local-model]').setValue('meins')
  expect(wrapper.get('[data-provider-limits]').text()).toBe('Cloud · Ohne PDF · Lange Gespräche: Neubeginn')
})
