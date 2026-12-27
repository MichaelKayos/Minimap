/**
 * Speichern und Zurücksetzen eines Prompttexts im Store (cli-aufrufe/50): Eine Ausnahme wird zu `unsaved`, und ein
 * Speichern lädt die Texte einmal, ob `prompts.changed` kommt oder nicht.
 */
import { flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { usePromptTextsStore } from '@src/renderer/src/stores/prompt-texts'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'

let api: FakeApi
beforeEach(() => {
  api = fakeApi()
  setActivePinia(createPinia())
})

async function store() {
  const texts = usePromptTextsStore()
  texts.allViews()
  await flushPromises()
  api.prompts.texts.mockClear()
  return texts
}

it('eine Ausnahme beim Speichern oder Zurücksetzen wird zu unsaved, ohne neu zu lesen', async () => {
  const texts = await store()
  api.prompts.setOverride.mockRejectedValue(new Error('weg'))
  api.prompts.resetOverride.mockRejectedValue(new Error('weg'))
  expect(await texts.save('mail.summary', 'de', 'Neu.')).toEqual({ reason: 'unsaved' })
  expect(await texts.reset('mail.summary', 'de')).toEqual({ reason: 'unsaved' })
  expect(api.prompts.texts).not.toHaveBeenCalled()
})

it.each([true, false])('Speichern und Zurücksetzen laden die Texte je einmal (prompts.changed: %s)', async (emits) => {
  const texts = await store()
  const written = () => {
    if (emits) api.emit('prompts.changed', { id: 'mail.summary', language: 'de' })
    return { saved: true as const }
  }
  api.answer(contract.prompts.setOverride, written)
  api.answer(contract.prompts.resetOverride, written)
  await texts.save('mail.summary', 'de', 'Neu.')
  expect(api.prompts.texts).toHaveBeenCalledTimes(1)
  await texts.reset('mail.summary', 'de')
  expect(api.prompts.texts).toHaveBeenCalledTimes(2)
})

it('ist nach dem Speichern schon mit dem neuen Text gelesen; eine ältere Antwort ersetzt ihn nicht', async () => {
  const texts = await store()
  const base = texts.allViews().find((view) => view.id === 'mail.summary' && view.language === 'de')!
  const held: (() => void)[] = []
  const answer = (text: string) => ({ language: 'de' as const, texts: [{ ...base, text }] })
  api.prompts.texts.mockImplementationOnce(async () => {
    await new Promise<void>((resolve) => held.push(resolve))
    return answer('Alt.')
  })
  api.emit('prompts.changed', { id: 'mail.summary', language: 'de' })
  api.answer(contract.prompts.texts, () => answer('Neu.'))
  api.answer(contract.prompts.setOverride, () => ({ saved: true }))
  await texts.save('mail.summary', 'de', 'Neu.')
  expect(texts.allViews()[0]?.text).toBe('Neu.')
  held.forEach((release) => release())
  await flushPromises()
  expect(texts.allViews()[0]?.text).toBe('Neu.')
})
