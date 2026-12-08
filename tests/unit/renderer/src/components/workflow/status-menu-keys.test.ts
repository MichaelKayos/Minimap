import { describe, expect, it } from 'vitest'
import { menuKey } from '../../../../../../src/renderer/src/components/workflow/menu-keys'

/* Die Tasten im Statusmenü der Ticket-Details (workflow-board/43) entscheidet `menuKey` wie im Menü „Neu ▾“. */
type Press = Parameters<typeof menuKey>[0]
const press = (key: string, patch: Partial<Press> = {}): Press => ({
  key, ctrlKey: false, metaKey: false, altKey: false, ...patch
})
const words = ['Triagieren', 'Rückfrage', 'Bereit für Agent', 'Bereit für Mensch', 'In Arbeit']
const statusMenuKey = (event: Press, at: number) => menuKey(event, at, words.length, words)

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
