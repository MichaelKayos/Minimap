import { describe, expect, it } from 'vitest'
import { menuKey, menuToggleKey } from '@src/renderer/src/menus/menu-keyboard'

const press = (key: string, fields: Partial<KeyboardEvent> = {}) => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...fields
})
const words = ['ungeklärt', 'wartet auf Angaben', 'bereit für Agent', 'für Menschen', 'verworfen']

describe('menuToggleKey', () => {
  it('öffnet mit Pfeil runter, Enter und Leertaste beim gewählten, mit Pfeil hoch beim letzten', () => {
    expect(['ArrowDown', 'Enter', ' '].map(menuToggleKey)).toEqual(['current', 'current', 'current'])
    expect(menuToggleKey('ArrowUp')).toBe('last')
    expect(menuToggleKey('a')).toBeUndefined()
  })
})

describe('menuKey', () => {
  it('Esc schließt, Tab verlässt', () => {
    expect(menuKey(press('Escape'), 0, 5)).toEqual({ kind: 'close' })
    expect(menuKey(press('Tab'), 0, 5)).toEqual({ kind: 'leave' })
  })

  it('Pfeile laufen im Kreis, Pos1 und Ende an den Rand', () => {
    expect(menuKey(press('ArrowDown'), 4, 5)).toEqual({ kind: 'focus', index: 0 })
    expect(menuKey(press('ArrowUp'), 0, 5)).toEqual({ kind: 'focus', index: 4 })
    expect(menuKey(press('ArrowDown'), 1, 5)).toEqual({ kind: 'focus', index: 2 })
    expect(menuKey(press('Home'), 3, 5)).toEqual({ kind: 'focus', index: 0 })
    expect(menuKey(press('End'), 0, 5)).toEqual({ kind: 'focus', index: 4 })
    // Ohne Fokus im Menü: runter zum ersten.
    expect(menuKey(press('ArrowDown'), -1, 5)).toEqual({ kind: 'focus', index: 0 })
  })

  it('ein Buchstabe springt zum nächsten Wort mit diesem Anfang, auch über das Ende hinaus', () => {
    expect(menuKey(press('f'), 0, 5, words)).toEqual({ kind: 'focus', index: 3 })
    expect(menuKey(press('V'), 0, 5, words)).toEqual({ kind: 'focus', index: 4 })
    expect(menuKey(press('u'), 3, 5, words)).toEqual({ kind: 'focus', index: 0 })
    expect(menuKey(press('w'), 1, 5, words)).toEqual({ kind: 'focus', index: 1 })
    expect(menuKey(press('x'), 0, 5, words)).toBeUndefined()
  })

  it('Buchstaben nur mit Wörtern, ohne Modifikator und ohne Leerzeichen', () => {
    expect(menuKey(press('f'), 0, 5)).toBeUndefined()
    expect(menuKey(press('f', { ctrlKey: true }), 0, 5, words)).toBeUndefined()
    expect(menuKey(press('f', { metaKey: true }), 0, 5, words)).toBeUndefined()
    expect(menuKey(press('f', { altKey: true }), 0, 5, words)).toBeUndefined()
    expect(menuKey(press(' '), 0, 5, words)).toBeUndefined()
    expect(menuKey(press('Enter'), 0, 5, words)).toBeUndefined()
  })
})

const statusWords = ['Triagieren', 'Rückfrage', 'Bereit für Agent', 'Bereit für Mensch', 'In Arbeit']
const statusMenuKey = (event: ReturnType<typeof press>, at: number) =>
  menuKey(event, at, statusWords.length, statusWords)

/* Die Tasten im Statusmenü der Ticket-Details (workflow-board/43) entscheidet `menuKey` wie im Menü „Neu ▾“. */
describe('Tasten im Statusmenü (workflow-board/43)', () => {
  it('schließt mit Esc samt Fokus zurück und verlässt es mit Tab', () => {
    expect(statusMenuKey(press('Escape'), 2)).toEqual({ kind: 'close' })
    expect(statusMenuKey(press('Tab'), 2)).toEqual({ kind: 'leave' })
  })

  it('geht mit den Pfeilen einen Eintrag weiter, mit Pos1 und Ende an die Ränder', () => {
    expect(statusMenuKey(press('ArrowDown'), 2)).toEqual({ kind: 'focus', index: 3 })
    expect(statusMenuKey(press('ArrowUp'), 2)).toEqual({ kind: 'focus', index: 1 })
    // Ohne Fokus im Menü beginnt ↓ beim ersten; ringsum.
    expect(statusMenuKey(press('ArrowDown'), -1)).toEqual({ kind: 'focus', index: 0 })
    expect(statusMenuKey(press('ArrowUp'), 0)).toEqual({ kind: 'focus', index: 4 })
    expect(statusMenuKey(press('Home'), 3)).toEqual({ kind: 'focus', index: 0 })
    expect(statusMenuKey(press('End'), 0)).toEqual({ kind: 'focus', index: 4 })
  })

  it('springt mit einem Buchstaben zum nächsten Wort mit diesem Anfang, ringsum', () => {
    expect(statusMenuKey(press('b'), 0)).toEqual({ kind: 'focus', index: 2 })
    expect(statusMenuKey(press('B'), 2)).toEqual({ kind: 'focus', index: 3 })
    expect(statusMenuKey(press('b'), 3)).toEqual({ kind: 'focus', index: 2 })
    expect(statusMenuKey(press('t'), 0)).toEqual({ kind: 'focus', index: 0 })
    expect(statusMenuKey(press('r'), -1)).toEqual({ kind: 'focus', index: 1 })
  })

  it('lässt andere Tasten in Ruhe', () => {
    expect(statusMenuKey(press('x'), 0)).toBeUndefined()
    expect(statusMenuKey(press(' '), 0)).toBeUndefined()
    expect(statusMenuKey(press('Enter'), 0)).toBeUndefined()
    expect(statusMenuKey(press('b', { ctrlKey: true }), 0)).toBeUndefined()
    expect(statusMenuKey(press('b', { metaKey: true }), 0)).toBeUndefined()
    expect(statusMenuKey(press('b', { altKey: true }), 0)).toBeUndefined()
    expect(statusMenuKey(press('toString'), 0)).toBeUndefined()
  })
})
