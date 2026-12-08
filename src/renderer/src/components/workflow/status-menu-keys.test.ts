import { describe, expect, it } from 'vitest'
import { statusMenuKey, type StatusMenuKeyEvent } from './status-menu-keys'

const press = (key: string, patch: Partial<StatusMenuKeyEvent> = {}): StatusMenuKeyEvent => ({
  key, ctrlKey: false, metaKey: false, altKey: false, ...patch
})
const words = ['Triagieren', 'Rückfrage', 'Bereit für Agent', 'Bereit für Mensch', 'In Arbeit']

describe('Tasten im Statusmenü (workflow-board/43)', () => {
  it('schließt mit Esc samt Fokus zurück und mit Tab ohne', () => {
    expect(statusMenuKey(press('Escape'), 2, words)).toEqual({ kind: 'close', returnFocus: true })
    expect(statusMenuKey(press('Tab'), 2, words)).toEqual({ kind: 'close', returnFocus: false })
  })

  it('geht mit den Pfeilen einen Eintrag weiter, mit Pos1 und Ende an die Ränder', () => {
    expect(statusMenuKey(press('ArrowDown'), 2, words)).toEqual({ kind: 'focus', at: 3 })
    expect(statusMenuKey(press('ArrowUp'), 2, words)).toEqual({ kind: 'focus', at: 1 })
    // Ohne Fokus im Menü beginnt ↓ beim ersten; ringsum rechnet das Menü.
    expect(statusMenuKey(press('ArrowDown'), -1, words)).toEqual({ kind: 'focus', at: 0 })
    expect(statusMenuKey(press('Home'), 3, words)).toEqual({ kind: 'focus', at: 0 })
    expect(statusMenuKey(press('End'), 0, words)).toEqual({ kind: 'focus', at: -1 })
  })

  it('springt mit einem Buchstaben zum nächsten Wort mit diesem Anfang, ringsum', () => {
    expect(statusMenuKey(press('b'), 0, words)).toEqual({ kind: 'focus', at: 2 })
    expect(statusMenuKey(press('B'), 2, words)).toEqual({ kind: 'focus', at: 3 })
    expect(statusMenuKey(press('b'), 3, words)).toEqual({ kind: 'focus', at: 2 })
    expect(statusMenuKey(press('t'), 0, words)).toEqual({ kind: 'focus', at: 0 })
    expect(statusMenuKey(press('r'), -1, words)).toEqual({ kind: 'focus', at: 1 })
  })

  it('lässt andere Tasten in Ruhe', () => {
    expect(statusMenuKey(press('x'), 0, words)).toBeUndefined()
    expect(statusMenuKey(press(' '), 0, words)).toBeUndefined()
    expect(statusMenuKey(press('Enter'), 0, words)).toBeUndefined()
    expect(statusMenuKey(press('b', { ctrlKey: true }), 0, words)).toBeUndefined()
    expect(statusMenuKey(press('b', { metaKey: true }), 0, words)).toBeUndefined()
    expect(statusMenuKey(press('b', { altKey: true }), 0, words)).toBeUndefined()
    expect(statusMenuKey(press('toString'), 0, words)).toBeUndefined()
  })
})
