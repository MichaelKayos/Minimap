import { describe, expect, it } from 'vitest'
import { de } from '../../../../src/shared/i18n/de'
import { en } from '../../../../src/shared/i18n/en'
import {
  languageFromArguments,
  messagesFor,
  resolveLanguage,
  systemLanguage,
  toLanguageSetting
} from '../../../../src/shared/i18n'

/** Alle Pfade zu Blättern, Funktionen zählen als Blatt. */
function leaves(value: unknown, prefix = ''): string[] {
  if (typeof value !== 'object' || value === null) return [prefix]
  return Object.entries(value).flatMap(([key, child]) => leaves(child, prefix ? `${prefix}.${key}` : key))
}

describe('Sprache', () => {
  it('folgt dem System: Deutsch nur für Deutsch', () => {
    expect(systemLanguage(['de-AT', 'en-US'])).toBe('de')
    expect(systemLanguage(['DE'])).toBe('de')
    expect(systemLanguage(['fr-FR', 'de-DE'])).toBe('en')
    expect(systemLanguage([])).toBe('en')
  })

  it('die Wahl schlägt das System, MINIMAP_LANGUAGE schlägt alles', () => {
    expect(resolveLanguage('system', ['fr-FR'])).toBe('en')
    expect(resolveLanguage('de', ['fr-FR'])).toBe('de')
    expect(resolveLanguage('en', ['de-DE'])).toBe('en')
    expect(resolveLanguage('en', ['de-DE'], 'de')).toBe('de')
    expect(resolveLanguage('de', ['de-DE'], 'xx')).toBe('de')
  })

  it('Unbekanntes in der Datei heißt system', () => {
    expect(toLanguageSetting('fr')).toBe('system')
    expect(toLanguageSetting(undefined)).toBe('system')
    expect(toLanguageSetting('en')).toBe('en')
  })

  it('liest den Schalter des Fensters', () => {
    expect(languageFromArguments(['electron', '--minimap-language=en'])).toBe('en')
    expect(languageFromArguments(['electron'])).toBe('de')
  })
})

describe('Katalog', () => {
  it('Englisch hat dieselben Einträge wie Deutsch', () => {
    expect(leaves(en).sort()).toEqual(leaves(de).sort())
  })

  it('kein Eintrag ist leer', () => {
    for (const language of ['de', 'en'] as const) {
      for (const path of leaves(messagesFor(language))) {
        const value = path
          .split('.')
          .reduce<unknown>((at, key) => (at as Record<string, unknown>)[key], messagesFor(language))
        if (typeof value === 'string') expect(value, `${language}: ${path}`).not.toBe('')
      }
    }
  })
})

describe('Anführungszeichen', () => {
  it('deutsch „…“, englisch "…"', () => {
    expect(de.dialogs.stop.question('Plan')).toBe('„Plan“ beenden?')
    expect(en.dialogs.stop.question('Plan')).toBe('End "Plan"?')
    expect(en.dialogs.stop.failed('Plan')).not.toMatch(/[„“]/)
  })
})
