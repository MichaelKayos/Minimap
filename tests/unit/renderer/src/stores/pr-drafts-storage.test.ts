/** Eine bewusste zweite Bestätigung gilt nur für die gerade geprüfte Eingabe. */
import { expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import { deferred } from '@tests/support/deferred'
import { fields, setup } from './pr-drafts.testutil'

function unreadable() {
  const { api, draft, store } = setup()
  const attempts: string[] = []
  api.answer(contract.native.composerDraft, ({ change }) => {
    attempts.push(change ? 'schreiben' : 'lesen')
    return { reason: 'storage' }
  })
  const send = () => store.submit('new:', { fields })
  async function warn() {
    expect(await send()).toBeUndefined()
    expect(draft).toMatchObject({ busy: false, error: 'draftUnreadable' })
    expect(api.native.open).not.toHaveBeenCalled()
    expect(api.native.start).not.toHaveBeenCalled()
  }
  return { api, draft, store, attempts, send, warn }
}

it.each(['storage', 'Ausnahme'])('liest beim zweiten Klick neu und versucht die Reparatur (%s)', async (failure) => {
  const { api, draft, store, attempts, send, warn } = unreadable()
  if (failure === 'Ausnahme') api.native.composerDraft.mockRejectedValueOnce(new Error('Lesefehler'))
  await store.restorePrompt(draft)
  await warn()
  expect(attempts).not.toContain('schreiben')
  attempts.length = 0
  expect(await send()).toBeDefined()
  expect(attempts).toEqual(['lesen', 'schreiben'])
  expect(api.native.composerDraft).toHaveBeenCalledWith({
    composer: draft.composer,
    change: { previous: null, draft: expect.objectContaining({ text: 'CSV' }) }
  })
  expect(api.native.start).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ prompt: 'CSV' }))
})

it('wertet eine automatische Sicherung nicht als Bestätigung und warnt bei neuem Text erneut', async () => {
  const { api, draft, store, attempts, send, warn } = unreadable()
  await store.restorePrompt(draft)
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    store.autosave(draft)
    await vi.advanceTimersByTimeAsync(500)
  } finally {
    vi.useRealTimers()
  }
  await warn()
  draft.prompt = 'Neue Eingabe'
  await warn()
  expect(attempts).not.toContain('schreiben')
  expect(await send()).toBeDefined()
  expect(api.native.start).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ prompt: 'Neue Eingabe' }))
})

it('sperrt den zweiten Versuch weiter, wenn beim erneuten Lesen die Antwort ausbleibt', async () => {
  const { api, draft, store, send, warn } = unreadable()
  await store.restorePrompt(draft)
  await warn()
  const gate = deferred<void>()
  api.answer(contract.native.composerDraft, async () => {
    await gate.promise
    return { reason: 'storage' }
  })
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    const sending = send()
    await vi.advanceTimersByTimeAsync(10_001)
    expect(await sending).toBeUndefined()
    expect(draft).toMatchObject({ error: 'draftRead', prompt: 'CSV', busy: false })
    expect(api.native.open).not.toHaveBeenCalled()
    expect(api.native.start).not.toHaveBeenCalled()
  } finally {
    gate.resolve()
    vi.useRealTimers()
  }
})

it('gibt eine zuvor geladene Fassung bei späteren Lesefehlern auch nach zwei Klicks nicht frei', async () => {
  const { api, draft, store, send } = unreadable()
  const saved = { text: 'CSV', revision: 'alt', quote: '', items: [], references: [] }
  api.answer(contract.native.composerDraft, () => ({ value: saved }))
  await store.restorePrompt(draft)
  expect(draft.revision).toBe(saved.revision)
  api.answer(contract.native.composerDraft, () => ({ reason: 'storage' }))
  expect(await send()).toBeUndefined()
  expect(await send()).toBeUndefined()
  expect(draft).toMatchObject({ prompt: saved.text, revision: saved.revision })
  expect(api.native.open).not.toHaveBeenCalled()
  expect(api.native.start).not.toHaveBeenCalled()
})

it('behält nach erfolgreicher Reparatur die neue Revision bis zum Öffnen', async () => {
  const { api, draft, store, send, warn } = unreadable()
  await store.restorePrompt(draft)
  await warn()
  api.answer(contract.native.composerDraft, ({ change, clear }) => {
    if (clear) return { value: null }
    return change ? { value: change.draft } : { reason: 'storage' }
  })
  expect(await send()).toBeDefined()
  expect(draft.revision).toBeTruthy()
  expect(api.native.open).toHaveBeenCalledWith(expect.objectContaining({ revision: draft.revision }))
})

it('lässt beim Reparaturversuch die inzwischen gespeicherte andere Fassung unangetastet', async () => {
  const { api, draft, store, send, warn } = unreadable()
  await store.restorePrompt(draft)
  await warn()
  api.answer(contract.native.composerDraft, ({ change }) => ({ reason: change ? 'busy' : 'storage' }))
  expect(await send()).toBeUndefined()
  expect(draft.error).toBe('draftConflict')
  expect(api.native.open).not.toHaveBeenCalled()
  expect(api.native.start).not.toHaveBeenCalled()
})

it('verbraucht die Bestätigung auch bei einem gescheiterten Start ohne gespeicherte Revision', async () => {
  const { api, draft, store, send, warn } = unreadable()
  await store.restorePrompt(draft)
  await warn()
  api.native.open.mockResolvedValueOnce({ reason: 'busy' })
  expect(await send()).toBeUndefined()
  expect(api.native.open).toHaveBeenCalledTimes(1)
  draft.prompt = 'Anderer Auftrag'
  expect(await send()).toBeUndefined()
  expect(draft.error).toBe('draftUnreadable')
  expect(api.native.open).toHaveBeenCalledTimes(1)
  expect(api.native.start).not.toHaveBeenCalled()
})
