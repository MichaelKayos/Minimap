import { describe, expect, it } from 'vitest'
import { messagesFor } from '@src/shared/i18n'
import {
  readOptionalSettingNumber,
  readSettingNumber,
  rangeWord,
  toggled
} from '@src/renderer/src/settings/setting-number'

describe('Zahlenfelder der Seite Einstellungen (app-rahmen/84; Critique Runde 2, F3)', () => {
  it('eine ganze Zahl im Bereich gilt', () => {
    expect(readSettingNumber('5', 1, 32)).toEqual({ value: 5 })
    expect(readSettingNumber(' 32 ', 1, 32)).toEqual({ value: 32 })
    expect(readSettingNumber('1', 1, 32)).toEqual({ value: 1 })
  })

  it('außerhalb des Bereichs, leer, keine Zahl oder mit Komma: ungültig mit Grund, kein Wert', () => {
    for (const text of ['0', '33', '', 'abc', '2.5', '-1'])
      expect(readSettingNumber(text, 1, 32)).toEqual({ reason: 'range' })
  })

  it('ein freies Feld darf leer bleiben: „Ohne Grenze“ als undefined, sonst wie ein Pflichtfeld (app-rahmen/87)', () => {
    expect(readOptionalSettingNumber('', 1, 100)).toEqual({ value: undefined })
    expect(readOptionalSettingNumber('  ', 1, 100)).toEqual({ value: undefined })
    expect(readOptionalSettingNumber('7', 1, 100)).toEqual({ value: 7 })
    expect(readOptionalSettingNumber('0', 1, 100)).toEqual({ reason: 'range' })
    // Unlesbar (etwa „5e“): Das Feld meldet leer, gilt aber nicht als „Ohne Grenze“.
    expect(readOptionalSettingNumber('', 1, 100, true)).toEqual({ reason: 'range' })
    expect(readSettingNumber('', 1, 100, true)).toEqual({ reason: 'range' })
  })

  it('der Bereich als Wort, deutsch und englisch', () => {
    expect(rangeWord(messagesFor('de').settingsPage, 1, 32)).toBe('1 bis 32')
    expect(rangeWord(messagesFor('en').settingsPage, 1, 3650)).toBe('1 to 3650')
  })

  it('merkt ungültige Felder eines Abschnitts, ohne die Menge zu ändern', () => {
    const before = new Set(['days'])
    const after = toggled(before, 'mib', true)
    expect([...after]).toEqual(['days', 'mib'])
    expect([...before]).toEqual(['days'])
    expect([...toggled(after, 'days', false)]).toEqual(['mib'])
  })
})
