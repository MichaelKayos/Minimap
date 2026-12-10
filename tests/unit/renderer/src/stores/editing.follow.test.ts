import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { fakeApi } from '../../../api-module'
import { useEditingStore } from '@src/renderer/src/stores/editing'
import { settingDefaults } from '@src/shared/settings'

let store: ReturnType<typeof useEditingStore>
beforeEach(() => {
  setActivePinia(createPinia())
  store = useEditingStore()
})

describe('follow: der Schalter „Automatisch speichern“ aus den Einstellungen (app-rahmen/50)', () => {
  it('ist aus, bis der Hauptprozess etwas sagt', () => {
    expect(store.autoSave).toBe(false)
  })

  it('übernimmt die erste Antwort des Hauptprozesses', async () => {
    fakeApi().settings.all.mockResolvedValue({ ...settingDefaults(), autoSave: true })
    store.follow()
    await Promise.resolve()
    await Promise.resolve()
    expect(fakeApi().settings.all).toHaveBeenCalledOnce()
    expect(store.autoSave).toBe(true)
  })

  it('folgt jeder Änderung, die der Hauptprozess meldet, an und aus', async () => {
    store.follow()
    await Promise.resolve()
    expect(store.autoSave).toBe(false)

    fakeApi().emit('settings.changed', { key: 'autoSave', value: true })
    expect(store.autoSave).toBe(true)
    fakeApi().emit('settings.changed', { key: 'autoSave', value: false })
    expect(store.autoSave).toBe(false)
  })

  it('meldet sich nur einmal an, auch wenn mehrere Komponenten es rufen', () => {
    store.follow()
    store.follow()
    expect(fakeApi().settings.all).toHaveBeenCalledOnce()
    expect(fakeApi().listeners('settings.changed')).toBe(1)
  })
})
