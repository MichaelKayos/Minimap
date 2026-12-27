import { createPinia, setActivePinia } from 'pinia'
import { beforeEach, describe, expect, it } from 'vitest'
import { useSettingsPageStore } from '@src/renderer/src/stores/settings-page'

describe('Store settings-page (app-rahmen/84)', () => {
  beforeEach(() => setActivePinia(createPinia()))

  it('beginnt mit „Allgemein“, leerem Filter, ohne Ziel und ohne Fokuswunsch', () => {
    const page = useSettingsPageStore()
    expect(page.section).toBe('general')
    expect(page.query).toBe('')
    expect(page.takeTarget()).toBeUndefined()
    expect(page.takeFilter()).toBe(false)
  })

  it('ein Abschnitt ohne Zeile zeigt nur den Abschnitt; mit Zeile löst die Seite das Ziel genau einmal ein', () => {
    const page = useSettingsPageStore()
    page.open('documents')
    expect(page.section).toBe('documents')
    expect(page.target).toBeUndefined()
    page.open('providers', 'default-provider')
    expect(page.section).toBe('providers')
    expect(page.takeTarget()).toBe('default-provider')
    expect(page.takeTarget()).toBeUndefined()
    expect(page.section).toBe('providers')
  })

  it('derselbe Treffer zweimal ist zweimal ein neues Ziel', () => {
    const page = useSettingsPageStore()
    page.open('general', 'language')
    const first = page.target
    page.open('general', 'language')
    expect(page.target).not.toBe(first)
  })

  it('der Fokuswunsch für den Filter gilt einmal', () => {
    const page = useSettingsPageStore()
    page.requestFilter()
    expect(page.takeFilter()).toBe(true)
    expect(page.takeFilter()).toBe(false)
  })
})
