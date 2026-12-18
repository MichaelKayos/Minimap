import { describe, expect, it } from 'vitest'
import { defaultConfig } from '@src/shared/workflow/config'
import {
  blockerNote,
  codeParts,
  firstLine,
  footerNote,
  isDirty,
  keepReason
} from '@src/renderer/src/workflow/config-form'

const titles = {
  inbox: 'Eingang',
  clarify: 'Klären',
  ready: 'Bereit',
  build: 'Bauen',
  verify: 'Nachprüfen',
  closed: 'Geschlossen'
}
const config = defaultConfig(titles, 'a', 'b', 'c')

describe('keepReason', () => {
  // Bug 29: Der Grund, warum eine Spalte bleibt, war nur ein Tooltip am gesperrten Knopf.
  // Jetzt gibt es ihn als Wert, den die Zeile sichtbar zeigt und der Knopf (aria-disabled, fokussierbar) vorliest.
  it('nennt für die Abschlussspalte, benutzte Spalten und das Minimum je einen Grund', () => {
    expect(keepReason(config, 'closed', [])).toBe('closed')
    expect(keepReason(config, 'build', ['build'])).toBe('used')
    expect(keepReason(config, 'clarify', [])).toBeUndefined()
    const two = { ...config, columns: config.columns.filter(({ id }) => id === 'inbox' || id === 'closed') }
    expect(keepReason(two, 'inbox', [])).toBe('minimum')
  })
})

describe('isDirty', () => {
  it('erkennt eine Änderung am Entwurf', () => {
    expect(isDirty(structuredClone(config), config)).toBe(false)
    expect(isDirty({ ...config, prompt: 'x' }, config)).toBe(true)
    expect(isDirty(undefined, config)).toBe(false)
  })
})

describe('codeParts', () => {
  it('macht Platzhalter und Backticks zu Code', () => {
    expect(codeParts('Spalte (`stage`), {{datei}} und Text')).toEqual([
      { text: 'Spalte (', code: false },
      { text: 'stage', code: true },
      { text: '), ', code: false },
      { text: '{{datei}}', code: true },
      { text: ' und Text', code: false }
    ])
  })
})

describe('footerNote', () => {
  it('nennt einen Fehler vor dem, was das Speichern aufhält, und sonst nichts', () => {
    expect(footerNote('kaputt', 'Name fehlt')).toEqual({ text: 'kaputt', error: true })
    expect(footerNote(undefined, 'Name fehlt')).toEqual({ text: 'Name fehlt', error: false })
    expect(footerNote('', '')).toBeUndefined()
    expect(footerNote(undefined, undefined)).toBeUndefined()
  })
})

describe('blockerNote (infrastructure/27)', () => {
  it('nennt den Satz zum Grund, ohne Grund keinen', () => {
    const texts = { blockedRoot: 'Ordner prüfen', blockedTitle: 'Namen geben' }
    expect(blockerNote('root', texts)).toBe('Ordner prüfen')
    expect(blockerNote('title', texts)).toBe('Namen geben')
    expect(blockerNote(undefined, texts)).toBeUndefined()
  })
})

describe('firstLine', () => {
  it('nimmt die erste nicht leere Zeile', () => {
    expect(firstLine('\n  \n  Bearbeite {{datei}}\nmehr')).toBe('Bearbeite {{datei}}')
    expect(firstLine('')).toBe('')
  })
})
