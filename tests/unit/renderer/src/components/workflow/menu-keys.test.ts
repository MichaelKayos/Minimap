import { describe, expect, it } from 'vitest'
import { menuKey, menuToggleKey } from '../../../../../../src/renderer/src/components/workflow/menu-keys'

const press = (key: string, fields: Partial<KeyboardEvent> = {}) => ({ key, ctrlKey: false, metaKey: false, altKey: false, ...fields })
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
