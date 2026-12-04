import { describe, expect, it } from 'vitest'
import { keyActionOf, mouseActionOf, terminalKeysFor, type KeyInput } from './terminal-keys'

const key = (input: Partial<KeyInput> & Pick<KeyInput, 'key'>): KeyInput => ({
  type: 'keydown', code: '', ctrlKey: false, shiftKey: false, altKey: false, metaKey: false,
  isComposing: false, keyCode: 0, altGraph: false, ...input
})

describe('Tasten im Terminal unter Windows', () => {
  it('Strg+V und Strg+Umschalt+V fügen ein', () => {
    expect(keyActionOf(key({ key: 'v', ctrlKey: true }), false)).toEqual({ kind: 'paste' })
    expect(keyActionOf(key({ key: 'V', ctrlKey: true, shiftKey: true }), false)).toEqual({ kind: 'paste' })
  })

  it('Strg+C kopiert nur bei Markierung, sonst geht ^C durch', () => {
    expect(keyActionOf(key({ key: 'c', ctrlKey: true }), true)).toEqual({ kind: 'copy' })
    expect(keyActionOf(key({ key: 'c', ctrlKey: true }), false)).toEqual({ kind: 'pass' })
  })

  it('Strg+Umschalt+C kopiert die Markierung und schickt nie ^C; ohne Markierung tut es nichts (T14)', () => {
    expect(keyActionOf(key({ key: 'C', ctrlKey: true, shiftKey: true }), true)).toEqual({ kind: 'copy' })
    // Sonst stünde danach eine leere Zwischenablage da.
    expect(keyActionOf(key({ key: 'C', ctrlKey: true, shiftKey: true }), false)).toEqual({ kind: 'ignore' })
  })

  it('erkennt Strg+V und Strg+C auf Tastaturen ohne lateinische Buchstaben an der Taste (T14)', () => {
    // Russisches Layout: Die Taste V schreibt „м“, die Taste C „с“.
    expect(keyActionOf(key({ key: 'м', code: 'KeyV', ctrlKey: true }), false)).toEqual({ kind: 'paste' })
    expect(keyActionOf(key({ key: 'с', code: 'KeyC', ctrlKey: true }), true)).toEqual({ kind: 'copy' })
    // Gibt die Taste einen lateinischen Buchstaben, gilt der: Dvorak schreibt auf KeyV ein „k“.
    expect(keyActionOf(key({ key: 'k', code: 'KeyV', ctrlKey: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'v', code: 'Period', ctrlKey: true }), false)).toEqual({ kind: 'paste' })
  })

  it('Umschalt+Enter schickt eine neue Zeile statt abzuschicken', () => {
    expect(keyActionOf(key({ key: 'Enter', shiftKey: true }), false)).toEqual({ kind: 'send', data: '\n' })
    expect(keyActionOf(key({ key: 'Enter' }), false)).toEqual({ kind: 'pass' })
  })

  it('lässt AltGr, Strg+Alt und Akzent-Tasten unangetastet', () => {
    // AltGr+Q ergibt auf deutscher Tastatur @ und meldet Strg und Alt zugleich.
    expect(keyActionOf(key({ key: '@', code: 'KeyQ', ctrlKey: true, altKey: true, altGraph: true }), false))
      .toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'v', ctrlKey: true, altKey: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'Dead', code: 'Equal' }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'v', ctrlKey: true, isComposing: true }), false)).toEqual({ kind: 'pass' })
    expect(keyActionOf(key({ key: 'v', ctrlKey: true, keyCode: 229 }), false)).toEqual({ kind: 'pass' })
  })

  it('lässt Alt+V durch: so liest Claude Code ein Bild selbst', () => {
    expect(keyActionOf(key({ key: 'v', altKey: true }), false)).toEqual({ kind: 'pass' })
  })

  it('fasst nur keydown an: keyup und keypress gehen durch', () => {
    expect(keyActionOf(key({ type: 'keyup', key: 'v', ctrlKey: true }), false)).toEqual({ kind: 'pass' })
  })

  it('Rechtsklick kopiert bei Markierung, sonst fügt er ein', () => {
    expect(mouseActionOf(true)).toEqual({ kind: 'copy' })
    expect(mouseActionOf(false)).toEqual({ kind: 'paste' })
  })
})

describe('Tasten je System', () => {
  it('hängt unter macOS keinen Handler ein', () => {
    expect(terminalKeysFor({ id: 'darwin' })).toBeUndefined()
  })

  it('hängt unter Windows den Handler ein', () => {
    expect(terminalKeysFor({ id: 'win32' })).toEqual({ keyActionOf, mouseActionOf })
  })
})
