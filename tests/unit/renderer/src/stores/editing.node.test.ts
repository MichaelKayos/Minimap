import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi, type Mock } from 'vitest'
import { fakeApi } from '../../../api-module'
import type { FakeApi } from '../../../fake-api'
import type { EditGuard } from '@src/renderer/src/explorer/edit-guard'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { useSettingsStore } from '@src/renderer/src/stores/settings'

/** Die Fake-API dieses Tests (`tests/unit/setup-dom.ts` legt je Test eine frische an). */
let api: FakeApi
beforeEach(() => {
  api = fakeApi()
})

let store: ReturnType<typeof useEditingStore>
beforeEach(() => {
  vi.clearAllMocks()
  setActivePinia(createPinia())
  store = useEditingStore()
})

describe('Rückfrage vor dem Überschreiben', () => {
  it('nennt die Datei und überschreibt nur mit „Überschreiben“', async () => {
    const asked = store.askOverwrite('konflikt.txt')
    await vi.waitFor(() => expect(store.asking).toBeDefined())
    expect(store.asking?.message).toBe('„konflikt.txt“ wurde außerhalb geändert.')
    expect(store.asking?.choices.map(({ label }) => label)).toEqual(['Überschreiben', 'Abbrechen'])
    expect(api.app.focusWindow).toHaveBeenCalledOnce()
    store.asking!.resolve('overwrite')
    expect(await asked).toBe(true)
    expect(store.asking).toBeUndefined()

    const cancelled = store.askOverwrite('konflikt.txt')
    await vi.waitFor(() => expect(store.asking).toBeDefined())
    store.asking!.resolve(store.asking!.cancelId)
    expect(await cancelled).toBe(false)
  })
})

/** Eine offene Datei, wie `FilePreview` sie meldet. */
function fakeGuard(
  name: string,
  overrides: Partial<EditGuard> = {}
): EditGuard & {
  save: Mock<() => Promise<boolean>>
  autoSave: Mock<() => Promise<boolean>>
} {
  return {
    path: name,
    name,
    isDirty: () => true,
    canAutoSave: () => true,
    snapshot: () => undefined,
    ...overrides,
    save: vi.fn(() => Promise.resolve(true)),
    autoSave: vi.fn(() => Promise.resolve(true))
  } as never
}

/** Beantwortet die nächste Rückfrage und gibt ihre Knöpfe zurück. */
async function answer(store: ReturnType<typeof useEditingStore>, id: string): Promise<string[]> {
  await vi.waitFor(() => expect(store.asking).toBeDefined())
  const labels = store.asking!.choices.map(({ id: choice }) => choice)
  store.asking!.resolve(id)
  return labels
}

describe('Verlassen mit ungespeicherten Dateien', () => {
  it('ohne Änderungen fragt nichts und es geht', async () => {
    store.register('p1', fakeGuard('a.txt', { isDirty: () => false }))
    expect(store.hasUnsaved()).toBe(false)
    expect(await store.confirmLeave()).toBe(true)
    expect(store.asking).toBeUndefined()
  })

  it('„Abbrechen“ lässt alles, wie es war: nichts wird gespeichert', async () => {
    const guard = fakeGuard('a.txt')
    store.register('p1', guard)
    expect(store.hasUnsaved()).toBe(true)
    const left = store.confirmLeave()
    expect(await answer(store, 'cancel')).toEqual(['save', 'discard', 'cancel'])
    expect(await left).toBe(false)
    expect(guard.save).not.toHaveBeenCalled()
    expect(guard.autoSave).not.toHaveBeenCalled()
  })

  it('die Rückfrage nennt die Datei und Esc wählt „Abbrechen“', async () => {
    store.register('p1', fakeGuard('a.txt'))
    const left = store.confirmLeave()
    await vi.waitFor(() => expect(store.asking).toBeDefined())
    expect(store.asking?.message).toContain('a.txt')
    expect(store.asking?.cancelId).toBe('cancel')
    store.asking!.resolve(store.asking!.cancelId)
    expect(await left).toBe(false)
  })

  it('„Verwerfen“ geht, ohne zu schreiben', async () => {
    const guard = fakeGuard('a.txt')
    store.register('p1', guard)
    const left = store.confirmLeave()
    await answer(store, 'discard')
    expect(await left).toBe(true)
    expect(guard.save).not.toHaveBeenCalled()
  })

  it('„Speichern“ ruft guard.save() und geht, wenn es gelingt', async () => {
    const guard = fakeGuard('a.txt')
    store.register('p1', guard)
    const left = store.confirmLeave()
    await answer(store, 'save')
    expect(await left).toBe(true)
    expect(guard.save).toHaveBeenCalledOnce()
  })

  it('scheitert das Speichern, bleibt es beim Bleiben', async () => {
    const guard = fakeGuard('a.txt')
    guard.save.mockResolvedValue(false)
    store.register('p1', guard)
    const left = store.confirmLeave()
    await answer(store, 'save')
    expect(await left).toBe(false)
  })

  it('mehrere Dateien fragen einmal zusammen (Entscheidung 21); „Abbrechen“ lässt beide ungespeichert', async () => {
    const first = fakeGuard('a.txt')
    const second = fakeGuard('b.txt')
    store.register('p1', first)
    store.register('p2', second)
    const left = store.confirmLeave()
    await vi.waitFor(() => expect(store.asking?.message).toBe('„a.txt“, „b.txt“ haben ungespeicherte Änderungen.'))
    await answer(store, 'cancel')
    expect(await left).toBe(false)
    expect(store.asking).toBeUndefined()
    expect(first.save).not.toHaveBeenCalled()
    expect(second.save).not.toHaveBeenCalled()
  })

  it('nur die genannten Hälften zählen', async () => {
    store.register('p2', fakeGuard('b.txt'))
    expect(store.hasUnsaved(['p1'])).toBe(false)
    expect(await store.confirmLeave(['p1'])).toBe(true)
  })

  it('ein abgemeldeter Wächter fragt nicht mehr, ein fremder meldet nichts ab', async () => {
    const guard = fakeGuard('a.txt')
    store.register('p1', guard)
    store.unregister('p1', fakeGuard('anders.txt'))
    expect(store.hasUnsaved()).toBe(true)
    store.unregister('p1', guard)
    expect(store.hasUnsaved()).toBe(false)
  })
})

describe('Automatisch speichern beim Verlassen', () => {
  beforeEach(() => {
    useSettingsStore().set('autoSave', true)
  })

  it('speichert sofort und fragt nicht', async () => {
    const guard = fakeGuard('a.txt')
    store.register('p1', guard)
    expect(await store.confirmLeave()).toBe(true)
    expect(guard.autoSave).toHaveBeenCalledOnce()
    expect(guard.save).not.toHaveBeenCalled()
    expect(store.asking).toBeUndefined()
  })

  it('scheitert das Speichern, wird doch gefragt', async () => {
    const guard = fakeGuard('a.txt')
    guard.autoSave.mockResolvedValue(false)
    store.register('p1', guard)
    const left = store.confirmLeave()
    expect(await answer(store, 'cancel')).toEqual(['save', 'discard', 'cancel'])
    expect(await left).toBe(false)
  })

  it('steht eine Entscheidung zur Änderung von außen aus, wird nicht automatisch gespeichert, sondern gefragt', async () => {
    const guard = fakeGuard('a.txt', { canAutoSave: () => false })
    store.register('p1', guard)
    const left = store.confirmLeave()
    await answer(store, 'discard')
    expect(await left).toBe(true)
    expect(guard.autoSave).not.toHaveBeenCalled()
  })

  it('ohne den Schalter wird nie automatisch gespeichert', async () => {
    useSettingsStore().set('autoSave', false)
    const guard = fakeGuard('a.txt')
    store.register('p1', guard)
    const left = store.confirmLeave()
    await answer(store, 'discard')
    await left
    expect(guard.autoSave).not.toHaveBeenCalled()
  })
})
it('bricht vor dem ersten Schreiben ab und fragt nach Freigabe nicht erneut', async () => {
  const change = { action: 'create', path: 'Plan.md', body: 'Bitte prüfen' } as const
  const cancelled = store.saveReviewNote(change)
  await vi.waitFor(() => expect(store.asking?.detail).toContain('Git'))
  expect(store.asking?.defaultId).toBe('cancel')
  store.asking!.resolve('cancel')
  expect(await cancelled).toEqual({ reason: 'cancelled' })
  expect(api.preview.saveReviewNote).not.toHaveBeenCalled()
  api.preview.saveReviewNote.mockResolvedValue({ reason: 'denied' })
  const saved = store.saveReviewNote(change)
  await vi.waitFor(() => expect(store.asking?.detail).toContain('.minimap/reviews/notes/'))
  store.asking!.resolve('save')
  expect(await saved).toEqual({ reason: 'denied' })
  await store.saveReviewNote(change)
  expect(api.preview.saveReviewNote).toHaveBeenCalledTimes(2)
})
