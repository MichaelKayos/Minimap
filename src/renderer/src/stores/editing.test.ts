import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useEditingStore } from './editing'

/** Die Brücke zum Hauptprozess, nur mit dem, was der Store hier braucht. */
const api = vi.hoisted(() => ({ app: { focusWindow: vi.fn() } }))
vi.mock('../app/api', () => ({ api }))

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
