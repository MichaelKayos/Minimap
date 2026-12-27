import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import { cliCallMessages } from '@src/shared/i18n/cli-calls'
import { filterKey, matches, stepHit, type SettingEntry } from '@src/renderer/src/settings/settings-filter'
import { settingEntries } from '@src/renderer/src/settings/setting-entries'
import { sectionIds } from '@src/renderer/src/settings/settings-sections'

const de = { ...messagesFor('de'), ...cliCallMessages.de }
const en = { ...messagesFor('en'), ...cliCallMessages.en }

const entries: SettingEntry[] = [
  { label: 'Sprache', section: 'general', setting: 'language' },
  { label: 'Lokale Historie', section: 'documents', setting: 'history' },
  { label: 'Standard-Anbieter', section: 'providers', setting: 'default-provider' }
]

describe('Filter der Seite Einstellungen (app-rahmen/84, Entscheidung 7)', () => {
  it('findet nach der Beschriftung der Zeile, ohne Rücksicht auf Groß- und Kleinschreibung', () => {
    expect(matches(entries, de.settingsPage, 'sprach')).toEqual([entries[0]])
    expect(matches(entries, de.settingsPage, 'HISTORIE')).toEqual([entries[1]])
  })

  it('jedes Wort der Eingabe muss passen, auch über Abschnitt und Gruppe', () => {
    // „Vorgaben“ ist der Abschnitt, „Anbieter“ die Gruppe.
    expect(matches(entries, de.settingsPage, 'standard vorgaben')).toEqual([entries[2]])
    expect(matches(entries, de.settingsPage, 'dokumente historie')).toEqual([entries[1]])
    expect(matches(entries, de.settingsPage, 'sprache historie')).toEqual([])
  })

  it('ohne Eingabe keine Treffer; Leerzeichen allein zählen nicht', () => {
    expect(matches(entries, de.settingsPage, '')).toEqual([])
    expect(matches(entries, de.settingsPage, '   ')).toEqual([])
  })

  it('Pfeile wandern durch die Treffer; über dem ersten geht es zurück ins Feld, am Ende bleibt es beim letzten', () => {
    expect(stepHit(0, 'ArrowDown', 3)).toBe(1)
    expect(stepHit(2, 'ArrowDown', 3)).toBe(2)
    expect(stepHit(1, 'ArrowUp', 3)).toBe(0)
    expect(stepHit(0, 'ArrowUp', 3)).toBe('field')
  })

  it('Tasten im Feld: Enter wählt den ersten Treffer, Pfeil runter springt in die Treffer, Esc leert erst den Filter', () => {
    expect(filterKey('Enter', 'abc', 2)).toBe('pick-first')
    expect(filterKey('Enter', 'abc', 0)).toBeUndefined()
    expect(filterKey('ArrowDown', 'abc', 2)).toBe('into-hits')
    expect(filterKey('ArrowDown', 'abc', 0)).toBeUndefined()
    expect(filterKey('Escape', 'abc', 0)).toBe('clear')
    // Leer lässt Esc durch, etwa an die Schublade.
    expect(filterKey('Escape', '', 0)).toBeUndefined()
    expect(filterKey('a', 'abc', 2)).toBeUndefined()
  })
})

describe('Filterindex (app-rahmen/84)', () => {
  it('jede Einstellung nennt einen Abschnitt des Registers und eine Zeile', () => {
    for (const entry of settingEntries(de)) {
      expect(sectionIds).toContain(entry.section)
      expect(entry.label.trim()).not.toBe('')
      expect(entry.setting).toMatch(/^[a-z0-9-]+$/)
    }
  })

  it('jeder Abschnitt außer den leeren Unterpunkten hat mindestens einen Eintrag, auch MCP-Server', () => {
    const covered = new Set(settingEntries(de).map((entry) => entry.section))
    for (const section of ['general', 'documents', 'providers', 'autopilot', 'workflow', 'extensions', 'mcp-server'])
      expect(covered).toContain(section)
  })

  it('findet mit den Wörtern der Zeilen: Tage, Schrift, Tray, Port, Turns', () => {
    for (const word of ['tage', 'schrift', 'tray', 'port', 'turns'])
      expect(matches(settingEntries(de), de.settingsPage, word).length, word).toBeGreaterThan(0)
  })

  it('Englisch aus dem Katalog', () => {
    expect(matches(settingEntries(en), en.settingsPage, 'language').map((hit) => hit.setting)).toContain('language')
  })
})
