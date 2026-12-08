import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import { useEditingStore } from '../../../../../src/renderer/src/stores/editing'

let store: ReturnType<typeof useEditingStore>
beforeEach(() => {
  setActivePinia(createPinia())
  store = useEditingStore()
})

describe('follow: der Schalter „Automatisch speichern“ aus dem Hauptprozess', () => {
  it('ist aus, bis der Hauptprozess etwas sagt', () => {
    expect(store.autoSave).toBe(false)
  })

  it('übernimmt die erste Antwort des Hauptprozesses', async () => {
    fakeApi().preview.autoSave.mockResolvedValue(true)
    store.follow()
    await Promise.resolve()
    await Promise.resolve()
    expect(fakeApi().preview.autoSave).toHaveBeenCalledOnce()
    expect(store.autoSave).toBe(true)
  })

  it('folgt jeder Änderung, die der Hauptprozess meldet, an und aus', async () => {
    fakeApi().preview.autoSave.mockResolvedValue(false)
    store.follow()
    await Promise.resolve()
    expect(store.autoSave).toBe(false)

    fakeApi().emit('preview.autoSaveChanged', true)
    expect(store.autoSave).toBe(true)
    fakeApi().emit('preview.autoSaveChanged', false)
    expect(store.autoSave).toBe(false)
  })

  it('meldet sich nur einmal an, auch wenn mehrere Komponenten es rufen', () => {
    store.follow()
    store.follow()
    expect(fakeApi().preview.autoSave).toHaveBeenCalledOnce()
    expect(fakeApi().listeners('preview.autoSaveChanged')).toBe(1)
  })
})
