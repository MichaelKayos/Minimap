import { flushPromises } from '@vue/test-utils'
import { describe, expect, it } from 'vitest'
import { createFakeApi } from '../../../fake-api'
import { de } from '@src/shared/i18n/de'
import { en } from '@src/shared/i18n/en'
import { followLanguage } from '@src/renderer/src/composables/use-follow-language'
import { currentLanguage, m } from '@src/renderer/src/composables/use-i18n'

describe('followLanguage', () => {
  it('nimmt die Sprache vom Laden des Fensters, ohne auf die Nachfrage zu warten', () => {
    const api = createFakeApi({ language: 'en' })
    followLanguage(api)
    expect(currentLanguage()).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(m().start.title).toBe(en.start.title)
  })

  it('folgt einem Wechsel im Menü ohne Neuladen und zurück', () => {
    const api = createFakeApi({ language: 'de' })
    followLanguage(api)
    expect(m().start.title).toBe(de.start.title)
    api.emit('app.languageChanged', 'en')
    expect(currentLanguage()).toBe('en')
    expect(document.documentElement.lang).toBe('en')
    expect(m().start.title).toBe('Home')
    api.emit('app.languageChanged', 'de')
    expect(document.documentElement.lang).toBe('de')
    expect(m().start.title).toBe('Startseite')
  })

  it('meldet den Zuhörer ab, wenn sein Scope endet (architecture/100)', () => {
    const api = createFakeApi({ language: 'de' })
    const following = followLanguage(api)
    expect(api.listeners('app.languageChanged')).toBe(1)
    following.stop()
    expect(api.listeners('app.languageChanged')).toBe(0)
  })

  it('übernimmt nach „Neu laden“ die Sprache der Nachfrage, wenn der Wert vom Öffnen veraltet ist', async () => {
    const api = createFakeApi({ language: 'de', app: { language: () => Promise.resolve('en') } })
    followLanguage(api)
    expect(currentLanguage()).toBe('de')
    await flushPromises()
    expect(currentLanguage()).toBe('en')
  })

  it('bleibt bei der bekannten Sprache, wenn die Nachfrage scheitert', async () => {
    const api = createFakeApi({ language: 'en', app: { language: () => Promise.reject(new Error('x')) } })
    followLanguage(api)
    await flushPromises()
    expect(currentLanguage()).toBe('en')
  })
})
