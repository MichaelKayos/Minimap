import { describe, expect, it } from 'vitest'
import { currentLanguage, currentLocale, m, setLanguage } from '@src/renderer/src/composables/use-i18n'

describe('setLanguage', () => {
  it('schaltet die Texte und das Gebietsschema um', () => {
    setLanguage('en')
    expect(currentLanguage()).toBe('en')
    expect(currentLocale()).toBe('en-US')
    expect(m().start.title).toBe('Home')
    setLanguage('de')
    expect(currentLocale()).toBe('de-DE')
    expect(m().start.title).toBe('Startseite')
  })

  it('setzt `lang` am Dokument', () => {
    setLanguage('en')
    expect(document.documentElement.lang).toBe('en')
    setLanguage('de')
    expect(document.documentElement.lang).toBe('de')
  })
})
