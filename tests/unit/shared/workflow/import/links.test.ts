import { describe, expect, it } from 'vitest'
import { linkTarget, nameIndex, parentLink } from '@src/shared/workflow/import/links'
import { readImportEntries } from '@src/shared/workflow/import/source'

describe('Elternteil auflösen', () => {
  it.each([
    ['[[Vormerkungen]]', 'Vormerkungen'],
    ['[[Vormerkungen|Vormerken]]', 'Vormerkungen'],
    ['[[Vormerkungen#Regeln]]', 'Vormerkungen'],
    ['[[Vormerkungen#Regeln|Text]]', 'Vormerkungen'],
    ['[[Features/Vormerkungen.md]]', 'Vormerkungen'],
    ['Vormerkungen', 'Vormerkungen'],
    ['  Vormerkungen.md ', 'Vormerkungen'],
    ['Teil von [[Vormerkungen]]', 'Vormerkungen'],
    ['[[Vormerkungen', 'Vormerkungen']
  ])('`%s` zeigt auf `%s`', (value, name) => {
    expect(linkTarget(value)).toBe(name)
  })

  it('ohne Namen zeigt das Feld auf nichts', () => {
    for (const value of ['', '  ', '[[]]', '[[#Abschnitt]]', '[[|Text]]']) expect(linkTarget(value)).toBeUndefined()
  })

  const entries = readImportEntries([
    { path: 'Features/Vormerkungen.md', text: '' },
    { path: 'Backlog/R\u00fcckgabe.md', text: '' },
    { path: 'a/Notizen.md', text: '' },
    { path: 'b/notizen.md', text: '' }
  ])
  const index = nameIndex(entries)

  it('findet die Datei unabhängig vom Ordner und ohne Groß- und Kleinschreibung', () => {
    expect(parentLink('[[vormerkungen]]', index)).toEqual({ kind: 'found', entry: entries[1] })
    expect(parentLink('Ordner/Vormerkungen', index)).toMatchObject({ kind: 'found' })
  })

  it('Umlaute in NFD finden die Datei in NFC', () => {
    expect(parentLink('[[Ru\u0308ckgabe]]', index)).toMatchObject({ kind: 'found', entry: { name: 'R\u00fcckgabe' } })
  })

  it('unterscheidet fehlend, mehrdeutig und ohne Wert', () => {
    expect(parentLink('[[Saalplanung]]', index)).toEqual({ kind: 'missing' })
    expect(parentLink('[[Notizen]]', index)).toEqual({ kind: 'ambiguous' })
    expect(parentLink('', index)).toEqual({ kind: 'none' })
  })
})
