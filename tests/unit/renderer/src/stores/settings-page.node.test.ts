import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'

describe('Store settings-page (app-rahmen/75)', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('beginnt ohne Sprung mit „Allgemein“ als sichtbarer Gruppe', () => {
    const page = useSettingsPageStore()
    expect(page.jump).toBeUndefined()
    expect(page.visible).toBe('general')
    expect(page.take()).toBeUndefined()
  })

  it('ein Sprung macht die Gruppe gleich sichtbar, auch wenn die Seite sie nicht nach oben rollen kann', () => {
    const page = useSettingsPageStore()
    page.jumpTo('folder')
    expect(page.visible).toBe('folder')
    expect(page.jump).toBe('folder')
  })

  it('die Seite löst den Sprung genau einmal ein; die sichtbare Gruppe bleibt', () => {
    const page = useSettingsPageStore()
    page.jumpTo('providers')
    expect(page.take()).toBe('providers')
    expect(page.take()).toBeUndefined()
    expect(page.visible).toBe('providers')
  })

  it('ein späterer Sprung ersetzt einen noch offenen', () => {
    const page = useSettingsPageStore()
    page.jumpTo('documents')
    page.jumpTo('providers')
    expect(page.take()).toBe('providers')
  })
})
