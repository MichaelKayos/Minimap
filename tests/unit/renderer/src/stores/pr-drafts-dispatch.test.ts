import { expect, it } from 'vitest'
import { contract } from '@src/shared/contract'
import { fields, setup } from './pr-drafts.testutil'

const saved = { text: 'Auftrag', revision: 'A', quote: '', items: [], references: [] }
async function restored(dispatchUnclear = false) {
  const state = setup()
  const { api, draft, store } = state
  draft.prompt = ''
  api.answer(contract.native.composerDraft, ({ change }) => ({
    value: change?.draft ?? (dispatchUnclear ? { ...saved, dispatchUnclear: true as const } : saved)
  }))
  await store.restorePrompt(draft)
  return state
}

it('warnt nach dem Neustart vor einem nicht bestätigten Versand und lässt geänderten Text zu', async () => {
  const { api, draft, store } = await restored(true)
  expect(draft).toMatchObject({ error: 'dispatchUnclear', unclearPrompt: saved.text, prompt: saved.text })
  draft.prompt += ' '
  await store.submit('new:', { fields })
  expect(api.native.open).not.toHaveBeenCalled()
  draft.prompt = 'Anderer Auftrag'
  expect(await store.submit('new:', { fields })).toBeDefined()
  expect(api.native.start).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ prompt: draft.prompt }))
})

it('erkennt die Übergabe zwischen Laden und Klick und ersetzt die übergebene Revision nicht', async () => {
  const { api, draft, store } = await restored()
  api.answer(contract.native.composerDraft, () => ({ value: { ...saved, dispatchUnclear: true } }))
  await store.submit('new:', { fields })
  expect(api.native.start).not.toHaveBeenCalled()
  expect(draft.error).toBe('dispatchUnclear')
  expect(api.native.composerDraft).not.toHaveBeenCalledWith(expect.objectContaining({ change: expect.anything() }))
})

it('sendet die gerade geprüfte Fassung auch bei anschließendem Schreibfehler', async () => {
  const { api, store } = await restored()
  api.answer(contract.native.composerDraft, ({ change }) => (change ? { reason: 'storage' } : { value: saved }))
  expect(await store.submit('new:', { fields })).toBeDefined()
  expect(api.native.start).toHaveBeenCalledOnce()
  expect(api.native.open).toHaveBeenCalledWith(expect.objectContaining({ revision: 'A' }))
  expect(api.native.composerDraft).not.toHaveBeenCalledWith(expect.objectContaining({ change: expect.anything() }))
})

it('meldet den bereits bestätigten Versand, wenn die geladene Fassung nicht mehr da ist', async () => {
  const { api, draft, store } = await restored()
  api.answer(contract.native.composerDraft, () => ({ value: null }))
  await store.submit('new:', { fields })
  expect(draft.error).toBe('alreadySent')
  expect(api.native.open).not.toHaveBeenCalled()
})

it('meldet eine fremde Fassung auch bei unverändertem Text als Konflikt', async () => {
  const { api, draft, store } = await restored()
  api.answer(contract.native.composerDraft, () => ({ value: { ...saved, revision: 'B' } }))
  await store.submit('new:', { fields })
  expect(draft.error).toBe('draftConflict')
  expect(api.native.open).not.toHaveBeenCalled()
})

it('fügt einen möglicherweise schon versandten Auftrag nicht ungefragt in die neue Eingabe ein', async () => {
  const { api, draft, store } = setup()
  api.answer(contract.native.composerDraft, () => ({ value: { ...saved, dispatchUnclear: true } }))
  const reading = store.restorePrompt(draft)
  draft.prompt = 'Neue Eingabe'
  await reading
  expect(draft.prompt).toBe('Neue Eingabe')
  expect(draft.unclearPrompt).toBe(saved.text)
})

it('verwendet bei Speicherfehlern für neuen Text nicht die geladene Revision', async () => {
  const { api, draft, store } = await restored()
  draft.prompt = 'Neue Eingabe'
  api.answer(contract.native.composerDraft, () => ({ reason: 'storage' }))
  expect(await store.submit('new:', { fields })).toBeDefined()
  expect(api.native.open).toHaveBeenCalledWith(expect.objectContaining({ revision: undefined }))
  expect(api.native.composerDraft).not.toHaveBeenCalledWith(expect.objectContaining({ clear: 'A' }))
})

it('erklärt den unklaren Versand schon im ursprünglichen Formular', async () => {
  const { api, draft, store } = setup()
  api.answer(contract.native.start, () => ({ reason: 'unclear' }))
  await store.submit('new:', { fields })
  expect(draft).toMatchObject({ submitted: true, error: 'unknown' })
})
