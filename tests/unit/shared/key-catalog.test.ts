import { describe, expect, it } from 'vitest'
import { acceleratorOf } from '@src/shared/command-keys'
import { messagesFor } from '@src/shared/i18n'
import { keyCatalog, overviewAreas, type KeyCatalogEntry } from '@src/shared/key-catalog'

const entries = Object.entries(keyCatalog) as [string, KeyCatalogEntry][]

describe('Katalog der ortsgebundenen Kürzel (hotkeys-anzeigen/02)', () => {
  it('jeder Eintrag hat Texte in beiden Sprachen', () => {
    for (const language of ['de', 'en'] as const) {
      const m = messagesFor(language)
      for (const [id, entry] of entries) {
        expect(typeof entry.title(m), `${id} ${language}`).toBe('string')
        expect(entry.title(m).trim(), `${id} ${language}`).not.toBe('')
        if (entry.where) expect(entry.where(m).trim(), `${id} ${language}`).not.toBe('')
      }
    }
  })

  it('Deutsch und Englisch sind verschiedene Texte, wo der Katalog eigene Wörter hat', () => {
    const de = messagesFor('de')
    const en = messagesFor('en')
    for (const [id, entry] of entries) expect(entry.title(de), id).not.toBe(entry.title(en))
  })

  it('jeder Eintrag hat einen Bereich der Übersicht und mindestens eine Taste', () => {
    for (const [id, entry] of entries) {
      expect(overviewAreas, id).toContain(entry.area)
      expect(entry.keys.length, id).toBeGreaterThan(0)
    }
  })

  it('Tasten in der Schreibweise des Registers: Mod wird Cmd bzw. Strg', () => {
    expect(acceleratorOf(keyCatalog['close-window'].keys[0], 'darwin')).toBe('Command+W')
    expect(acceleratorOf(keyCatalog['close-window'].keys[0], 'win32')).toBe('Control+W')
  })

  it('die Terminal-Tasten gelten unter Windows und Linux, Cmd+Q nur unter macOS', () => {
    for (const [id, entry] of entries.filter(([, entry]) => entry.area === 'terminal'))
      expect(entry.hosts, id).toEqual(['win32', 'linux'])
    expect(keyCatalog.quit.hosts).toEqual(['darwin'])
  })

  it('auf der Startseite nur Kürzel aus Allgemein, Suche und Ansicht', () => {
    for (const [id, entry] of entries)
      if (entry.windows === 'start' || entry.windows === 'both')
        expect(['general', 'search', 'view'], id).toContain(entry.area)
  })
})
