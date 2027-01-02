import { deferred } from '@tests/support/deferred'
import { expect, it, vi } from 'vitest'
import { contract } from '@src/shared/contract'
import type { SavedDraft } from '@src/shared/sessions/native-draft'
import { fields, setup } from './pr-drafts.testutil'

const original: SavedDraft = { text: 'Erster Auftrag', revision: 'alt', quote: '', items: [], references: [] }

/** Das neue Fenster liest den Text, bevor der erste Start bestätigt wird. */
async function reloaded() {
  const { api, store, draft } = setup()
  draft.prompt = ''
  let row: SavedDraft | null = original
  api.answer(contract.native.composerDraft, ({ change, clear }) => {
    if (clear === row?.revision) row = null
    if (change) {
      if (change.previous !== (row?.revision ?? null)) return { reason: 'busy' }
      row = change.draft
    }
    return { value: row }
  })
  await store.restorePrompt(draft)
  expect(draft.prompt).toBe(original.text)
  const replace = (next: SavedDraft | null) => {
    row = next
  }
  return { api, store, draft, replace, saved: () => row }
}

async function autosave({ store, draft }: Awaited<ReturnType<typeof reloaded>>) {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    store.autosave(draft)
    await vi.advanceTimersByTimeAsync(500)
  } finally {
    vi.useRealTimers()
  }
}

it('sichert den neuen Text auch wenn der bestätigte Start die geladene Fassung inzwischen entfernt hat', async () => {
  const state = await reloaded()
  state.replace(null)
  state.draft.prompt = 'Neue Eingabe'
  await autosave(state)
  expect(state.saved()).toMatchObject({ text: 'Neue Eingabe', revision: state.draft.revision })
  expect(state.draft.error).toBeUndefined()
})

it('sendet nach dem Neuladen einen neuen Text auch ohne vorherige automatische Sicherung', async () => {
  const { api, draft, store, replace } = await reloaded()
  replace(null)
  draft.prompt = 'Neue Eingabe'
  expect(await store.submit('new:', { fields })).toBeDefined()
  expect(api.native.start).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ prompt: draft.prompt }))
})

it('überschreibt beim bloßen Wiederherstellen nicht die Revision und sendet den entfernten Text nie erneut', async () => {
  const state = await reloaded()
  await autosave(state)
  expect(state.saved()).toEqual(original)
  state.replace(null)
  for (const text of [original.text, original.text + ' ']) {
    state.draft.prompt = text
    await state.store.submit('new:', { fields })
    expect(state.api.native.open).not.toHaveBeenCalled()
    expect(state.saved()).toBeNull()
  }
})

it('behält bei einer konkurrierenden Fassung beide Texte getrennt und sendet nichts', async () => {
  const { api, store, draft, replace, saved } = await reloaded()
  const other = { ...original, revision: 'fremd', text: 'Anderer Kern' }
  replace(other)
  draft.prompt = 'Eigener Text'
  await store.submit('new:', { fields })
  expect(draft).toMatchObject({ prompt: 'Eigener Text', error: 'draftConflict' })
  expect(saved()).toEqual(other)
  expect(api.native.open).not.toHaveBeenCalled()
  replace(null)
  expect(await store.submit('new:', { fields })).toBeDefined()
  expect(api.native.start).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ prompt: 'Eigener Text' }))
})

it('erhält bei Textänderung während des Nachlesens den neuen Text und schreibt nichts zurück', async () => {
  const { api, store, draft } = await reloaded()
  draft.prompt = 'Erste Änderung'
  api.answer(contract.native.composerDraft, ({ change }) => {
    if (change) return { reason: 'busy' }
    draft.prompt = 'Zweite Änderung'
    return { value: null }
  })
  await store.submit('new:', { fields })
  expect(draft.prompt).toBe('Zweite Änderung')
  expect(api.native.open).not.toHaveBeenCalled()
})

it('mischt beim erneuten Öffnen nach einem Schreibkonflikt keinen fremden Text in die Eingabe', async () => {
  const { api, store, draft } = setup()
  draft.prompt = ''
  await store.restorePrompt(draft)
  draft.prompt = 'Meine neue Eingabe'
  api.answer(contract.native.composerDraft, ({ change }) => (change ? { reason: 'busy' } : { value: original }))
  await store.submit('new:', { fields })
  await store.restorePrompt(draft)
  expect(draft.prompt).toBe('Meine neue Eingabe')
  expect(draft.revision).toBeUndefined()
  expect(api.native.open).not.toHaveBeenCalled()
})

function delayedRead() {
  const { api, draft, store } = setup()
  const gate = deferred<void>()
  draft.prompt = ''
  let row = original
  api.answer(contract.native.composerDraft, async ({ change }) => {
    if (change) {
      if (change.previous !== row.revision) return { reason: 'busy' }
      row = change.draft
    } else await gate.promise
    return { value: row }
  })
  // Formular und Agentenwahl verwenden denselben Entwurf.
  const reading = Promise.all([store.restorePrompt(draft), store.restorePrompt(draft)])
  draft.prompt = 'Meine Eingabe'
  return { api, draft, store, reading, release: gate.resolve, saved: () => row }
}

const combined = original.text + '\n\nMeine Eingabe'

it.each(['vor', 'nach'])('verbindet beim ersten Lesen beide Texte (%s der automatischen Sicherung)', async (when) => {
  const { api, draft, store, reading, release, saved } = delayedRead()
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    store.autosave(draft)
    if (when === 'nach') await vi.advanceTimersByTimeAsync(500)
    expect(api.native.composerDraft).toHaveBeenCalledOnce()
    release()
    await reading
    await vi.advanceTimersByTimeAsync(500)
    expect(draft.prompt).toBe(combined)
    expect(saved()).toMatchObject({ text: combined, revision: draft.revision })
    expect(draft.error).toBeUndefined()
  } finally {
    release()
    vi.useRealTimers()
  }
})

it('sichert beim frühen Absenden den zusammengeführten Text und lässt ihn vor dem Versand prüfen', async () => {
  const { api, draft, store, reading, release, saved } = delayedRead()
  const sending = store.submit('new:', { fields })
  release()
  await reading
  expect(await sending).toBeUndefined()
  expect(api.native.open).not.toHaveBeenCalled()
  expect(draft.prompt).toBe(combined)
  expect(saved().text).toBe(combined)
  expect(draft.error).toBe('promptChanged')
  expect(await store.submit('new:', { fields })).toBeDefined()
  expect(api.native.start).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ prompt: combined }))
})

it('startet den unveränderten alten Text auch bei späterem Speicherfehler nicht', async () => {
  const { api, store, replace } = await reloaded()
  replace(null)
  await store.submit('new:', { fields })
  api.answer(contract.native.composerDraft, () => ({ reason: 'storage' }))
  await store.submit('new:', { fields })
  expect(api.native.open).not.toHaveBeenCalled()
})

it('liest vor dem Versand einer unveränderten Fassung den nachträglichen Startbeleg', async () => {
  const { api, store } = await reloaded()
  // Nach einem Löschfehler kann erst die nächste Abfrage den bestätigten Start feststellen.
  api.answer(contract.native.composerDraft, ({ change }) => ({ value: change?.draft ?? null }))
  await store.submit('new:', { fields })
  expect(api.native.open).not.toHaveBeenCalled()
  expect(api.native.start).not.toHaveBeenCalled()
})

it('lässt einen unveränderten, noch vorhandenen Entwurf einmal absenden', async () => {
  const { api, store } = await reloaded()
  expect(await store.submit('new:', { fields })).toBeDefined()
  expect(api.native.start).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ prompt: original.text }))
})

it.each([
  ['Erster Auftrag', 'Auftrag', 'Erster Auftrag\n\nAuftrag'],
  ['Auftrag', 'Erster Auftrag', 'Auftrag\n\nErster Auftrag'],
  ['Erster Auftrag', 'Erster Auftrag mit Zusatz', 'Erster Auftrag\n\nErster Auftrag mit Zusatz'],
  ['Erster Auftrag', 'Erster Auftrag', 'Erster Auftrag'],
  ['Erster Auftrag', '  Erster Auftrag  ', '  Erster Auftrag  '],
  ['Erster Auftrag', combined, combined],
  ['Beispiel:\n\n    run()', 'Beispiel:\n\nrun()', 'Beispiel:\n\n    run()\n\nBeispiel:\n\nrun()'],
  ['A\n\nB', 'A\n\nB\n\nC', 'A\n\nB\n\nC'],
  ['A\n\nB\n\nC', 'B\n\nC', 'A\n\nB\n\nC'],
  [combined, 'Meine Eingabe', combined]
])('erhält beide Texte und erkennt nur ganze Absätze wieder (%s, %s)', async (saved, text, expected) => {
  const { api, draft, store } = setup()
  draft.prompt = text
  api.answer(contract.native.composerDraft, () => ({ value: { ...original, text: saved } }))
  await store.restorePrompt(draft)
  expect(draft.prompt).toBe(expected)
  expect(draft.revision).toBe(original.revision)
})

it('erklärt eine belegte Vorbereitung der geladenen Fassung und behält den Text', async () => {
  const { api, draft, store, saved } = await reloaded()
  api.answer(contract.native.open, () => ({ reason: 'busy' }))
  expect(await store.submit('new:', { fields })).toBeUndefined()
  expect(api.native.open).toHaveBeenCalledWith(expect.objectContaining({ revision: original.revision }))
  expect(draft).toMatchObject({ error: 'preparedBusy', prompt: original.text, busy: false })
  expect(saved()).toEqual(original)
  expect(api.native.start).not.toHaveBeenCalled()
})

it('liest nach einem Fehler beim Öffnen erneut, auch wenn bereits Text im Formular steht', async () => {
  const { api, draft, store } = setup()
  draft.prompt = 'Meine Eingabe'
  api.answer(contract.native.composerDraft, () => ({ reason: 'storage' }))
  await store.restorePrompt(draft)
  expect(draft.prompt).toBe('Meine Eingabe')
  api.answer(contract.native.composerDraft, () => ({ value: original }))
  await store.restorePrompt(draft)
  expect(draft.prompt).toBe(combined)
  expect(draft.error).toBeUndefined()
})

it('beendet das Warten, ignoriert eine späte Antwort und liest beim nächsten Klick neu', async () => {
  const { api, draft, store } = setup()
  const gate = deferred<void>()
  api.answer(contract.native.composerDraft, async () => {
    await gate.promise
    return { value: { ...original, text: 'Zu spät' } }
  })
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    const reading = store.restorePrompt(draft)
    draft.prompt = 'Meine Eingabe'
    const sending = store.submit('new:', { fields })
    await vi.advanceTimersByTimeAsync(10_001)
    expect(draft.busy).toBe(false)
    await Promise.all([reading, sending])
    expect(api.native.open).not.toHaveBeenCalled()
    expect(draft.error).toBe('draftRead')
    expect(api.native.composerDraft).toHaveBeenCalledOnce()
    api.answer(contract.native.composerDraft, ({ change }) => ({ value: change?.draft ?? original }))
    await store.submit('new:', { fields })
    expect(draft.error).toBe('promptChanged')
    expect(api.native.open).not.toHaveBeenCalled()
    gate.resolve()
    await vi.advanceTimersByTimeAsync(1)
    expect(draft.prompt).toBe(combined)
  } finally {
    gate.resolve()
    vi.useRealTimers()
  }
})

it.each([false, true])('begrenzt auch die Folgeabfrage beim Versand (neue Eingabe %s)', async (edited) => {
  const { api, draft, store } = await reloaded()
  if (edited) draft.prompt = 'Neue Eingabe'
  const gate = deferred<void>()
  api.answer(contract.native.composerDraft, async ({ change }) => {
    if (change) return { reason: 'busy' }
    await gate.promise
    return { value: null }
  })
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    const sending = store.submit('new:', { fields })
    await vi.advanceTimersByTimeAsync(10_001)
    expect(draft.busy).toBe(false)
    await sending
    expect(draft.error).toBe('draftRead')
    expect(api.native.open).not.toHaveBeenCalled()
    expect(draft.prompt).toBe(edited ? 'Neue Eingabe' : original.text)
  } finally {
    gate.resolve()
    vi.useRealTimers()
  }
})
