import { describe, expect, it } from 'vitest'
import type { FoundRow } from '@src/shared/key-overview-filter'
import { keyOverviewKey, keyPieces, rangeParts, type KeyOverviewPress } from '@src/renderer/src/menus/key-overview-keys'

const press = (key: string, more: Partial<KeyOverviewPress> = {}): KeyOverviewPress => ({
  key,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  isComposing: false,
  inField: true,
  ...more
})

describe('Tasten im Dialog „Tastenkürzel“ (hotkeys-anzeigen/03)', () => {
  it('Esc leert zuerst einen Filter, dann schließt es', () => {
    expect(keyOverviewKey(press('Escape'), 'shift')).toBe('clear')
    expect(keyOverviewKey(press('Escape'), '')).toBe('close')
  })

  it('leert auch einen Filter nur aus Leerzeichen zuerst; Esc gilt überall im Dialog', () => {
    expect(keyOverviewKey(press('Escape'), '  ')).toBe('clear')
    expect(keyOverviewKey(press('Escape', { inField: false }), '')).toBe('close')
  })

  it('↑ und ↓ im Filter rollen die Liste, außerhalb des Filters nicht', () => {
    expect(keyOverviewKey(press('ArrowDown'), '')).toBe('scroll-down')
    expect(keyOverviewKey(press('ArrowUp'), 'x')).toBe('scroll-up')
    expect(keyOverviewKey(press('ArrowDown', { inField: false }), '')).toBeUndefined()
  })

  it('lässt Pfeile mit Modifier, andere Tasten und das Zusammensetzen von Zeichen in Ruhe', () => {
    expect(keyOverviewKey(press('ArrowDown', { shiftKey: true }), '')).toBeUndefined()
    expect(keyOverviewKey(press('ArrowUp', { metaKey: true }), '')).toBeUndefined()
    expect(keyOverviewKey(press('?'), '')).toBeUndefined()
    expect(keyOverviewKey(press('Escape', { isComposing: true }), 'x')).toBeUndefined()
  })

  it('ein druckbares Zeichen außerhalb des Filters geht in den Filter, auch `?` mit Umschalt', () => {
    expect(keyOverviewKey(press('k', { inField: false }), '')).toBe('type')
    expect(keyOverviewKey(press('?', { inField: false, shiftKey: true }), 'x')).toBe('type')
    expect(keyOverviewKey(press('ä', { inField: false }), '')).toBe('type')
  })

  it('außerhalb des Filters bleiben Leertaste, benannte Tasten und Kürzel mit Modifier, wo sie sind', () => {
    for (const key of [' ', 'Enter', 'Tab', 'ArrowDown'])
      expect(keyOverviewKey(press(key, { inField: false }), ''), key).toBeUndefined()
    for (const modifier of ['ctrlKey', 'metaKey', 'altKey'] as const)
      expect(keyOverviewKey(press('k', { inField: false, [modifier]: true }), ''), modifier).toBeUndefined()
    expect(keyOverviewKey(press('k', { inField: false, isComposing: true }), '')).toBeUndefined()
  })
})

describe('Tasten einer Zeile', () => {
  const row = (keys: string[], series: boolean, found: number[] = []): FoundRow => ({
    ids: ['x'],
    action: 'X',
    keys,
    keyNames: keys,
    series,
    found: { keys: found }
  })

  it('Alternativen stehen mit „oder“ dazwischen, markiert, wo der Filter passt', () => {
    expect(keyPieces(row(['?', 'Cmd+/'], false, [1]))).toEqual([
      { key: '?', or: false, found: false },
      { key: 'Cmd+/', or: true, found: true }
    ])
  })

  it('eine Reihe (← ↑ → ↓) steht ohne „oder“', () => {
    expect(keyPieces(row(['←', '↑'], true)).map((piece) => piece.or)).toEqual([false, false])
  })
})

describe('Markierter Text der Übersicht', () => {
  it('teilt den Text an der Stelle des Treffers', () => {
    expect(rangeParts('Zurück ins Raster', { start: 7, end: 10 })).toEqual([
      { text: 'Zurück ', match: false },
      { text: 'ins', match: true },
      { text: ' Raster', match: false }
    ])
  })

  it('ohne Treffer bleibt der Text ein Stück; Ränder ohne leere Stücke', () => {
    expect(rangeParts('Board', undefined)).toEqual([{ text: 'Board', match: false }])
    expect(rangeParts('Board', { start: 0, end: 5 })).toEqual([{ text: 'Board', match: true }])
    expect(rangeParts('Board', { start: 0, end: 2 })).toEqual([
      { text: 'Bo', match: true },
      { text: 'ard', match: false }
    ])
  })
})
