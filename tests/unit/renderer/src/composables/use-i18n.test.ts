import { describe, expect, it } from 'vitest'
import { currentLanguage, currentLocale, m, setLanguage } from '@src/renderer/src/composables/use-i18n'
import * as start from '@src/renderer/src/composables/use-start-i18n'
import { messagesFor } from '@src/shared/i18n'
import { startMessagesFor, type StartMessages } from '@src/shared/i18n/start'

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

  it('gilt für beide Zugänge zugleich, gleich welcher schaltet', () => {
    const shown = start.useStartMessages()
    setLanguage('en')
    expect([start.startText().start.title, shown.value.start.title, m().start.title]).toEqual(['Home', 'Home', 'Home'])
    start.setLanguage('de')
    expect([shown.value.start.title, m().start.title, currentLanguage()]).toEqual(['Startseite', 'Startseite', 'de'])
  })
})

it('ein Text außerhalb der Startseite scheitert im Einstieg an der Typprüfung', () => {
  // @ts-expect-error `files` gehört nicht zu `StartMessages`; im ganzen Katalog steht es.
  expect(start.startText().files).toBeUndefined()
  expect(m().files).toBeDefined()
})

it('die Texte der Startseite sind dieselben wie im ganzen Katalog, in beiden Sprachen', () => {
  for (const language of ['de', 'en'] as const) {
    const texts = startMessagesFor(language)
    for (const part of Object.keys(texts) as (keyof StartMessages)[])
      expect(texts[part], `${language} ${part}`).toBe(messagesFor(language)[part])
  }
})
