import { flushPromises } from '@vue/test-utils'
import { parse } from 'valibot'
import { expect, it } from 'vitest'
import { ollama } from '@src/shared/contract/ollama'
import { nativeSessionId } from '@src/shared/sessions/native-values'
import { createFakeApi } from '@tests/unit/fake-api'
import { mountWithApp } from '@tests/unit/mount'
import NativeSystemPrompt from '@src/renderer/src/components/sessions/NativeSystemPrompt.vue'

const sessionId = parse(nativeSessionId, '75cc9116-cc41-48df-a12e-8daf5cd164a1')

async function details(prompt: string | null) {
  const api = createFakeApi()
  api.answer(ollama.prompt, () => prompt)
  const { wrapper } = mountWithApp(NativeSystemPrompt, { api, props: { sessionId } })
  await flushPromises()
  return { wrapper, api }
}

it('zeigt den Systemprompt des letzten Laufs eingeklappt in den Session-Details (G17)', async () => {
  const { wrapper, api } = await details('Du arbeitest in /repo.\n\nAGENTS.md: …')
  expect(api.ollama.prompt).toHaveBeenCalledExactlyOnceWith(sessionId)
  expect(wrapper.get<HTMLDetailsElement>('details').element.open).toBe(false)
  expect(wrapper.get('summary').text()).toBe('Systemprompt')
  expect(wrapper.get('pre').text()).toBe('Du arbeitest in /repo.\n\nAGENTS.md: …')
})

it('ohne Lauf kein Eintrag', async () => {
  const { wrapper } = await details(null)
  expect(wrapper.find('details').exists()).toBe(false)
})
