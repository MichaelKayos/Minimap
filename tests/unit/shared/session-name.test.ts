import { describe, expect, it } from 'vitest'
import { cleanSessionName } from '../../../src/shared/session-name'

describe('cleanSessionName', () => {
  it('lässt einen gewöhnlichen Namen, wie er ist', () => {
    expect(cleanSessionName('Login-Fehler: Über & "so" (neu) @heute')).toBe(
      'Login-Fehler: Über & "so" (neu) @heute'
    )
  })

  it('macht aus allem, was etwas abschicken oder auslösen könnte, Leerraum', () => {
    // Enter, Zeilenumbruch, Escape-Folge, Ende des Einfügens, Strg+C, C1.
    expect(cleanSessionName('a\rb\nc\u001b[Ad\u001b[201~e\u0003f\u009bg\u007fh\u0000i')).toBe(
      'a b c [Ad [201~e f g h i'
    )
    // Zeilen- und Absatztrenner, gedrehte Schreibrichtung, unsichtbare Zeichen.
    expect(cleanSessionName('a\u2028b\u2029c\u202ed\u200be\u200df\ufeffg\ue000h')).toBe(
      'a b c d e f g h'
    )
    // Ein halbes Zeichenpaar.
    expect(cleanSessionName('a\ud800b')).toBe('a b')
  })

  it('fasst Leerraum zusammen und schneidet ihn am Rand weg', () => {
    expect(cleanSessionName(' \t Neuer \n\n  Name  ')).toBe('Neuer Name')
  })

  // Mit „\“ davor macht Enter in claude eine neue Zeile, statt abzuschicken.
  it('lässt keinen Backslash am Ende stehen', () => {
    expect(cleanSessionName('Pfad C\\')).toBe('Pfad C')
    expect(cleanSessionName('a \\ \\\\ ')).toBe('a')
    expect(cleanSessionName('a\\b')).toBe('a\\b')
  })

  it('kürzt auf 200 Zeichen, ohne ein Zeichen zu zerteilen', () => {
    expect(cleanSessionName('x'.repeat(250))).toBe('x'.repeat(200))
    expect(cleanSessionName(`${'x'.repeat(199)}🙂`)).toBe('x'.repeat(199))
    expect(cleanSessionName(`${'x'.repeat(198)} \\y`)).toBe('x'.repeat(198))
  })

  it('ist leer, wenn nichts Sichtbares bleibt', () => {
    expect(cleanSessionName(' \r\n\u001b\u200b\\ ')).toBe('')
  })
})
