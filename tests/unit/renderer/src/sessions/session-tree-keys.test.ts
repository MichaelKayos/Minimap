import { describe, expect, it } from 'vitest'
import { treeKey, type KeyRow, type TreePress } from '../../../../../src/renderer/src/sessions/session-tree-keys'

const press = (key: string, more: Partial<TreePress> = {}): TreePress => ({
  key,
  altKey: false,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  isComposing: false,
  ...more
})

const row = (key: string, more: Partial<KeyRow> = {}): KeyRow => ({ node: { key }, ...more })

/** f (offen) mit s1 und g (zu, hat Kinder); h (zu); s2 ohne Kinder. */
const f = row('f', { expanded: true })
const s1 = row('s1', { parentKey: 'f' })
const g = row('g', { expanded: false, parentKey: 'f' })
const h = row('h', { expanded: false })
const s2 = row('s2')
const rows = [f, s1, g, h, s2]
const calm = { searching: false, typing: false }

describe('Tasten im Baum der Sessions', () => {
  it.each([
    ['ArrowDown', 'f', 's1'],
    ['ArrowDown', 's2', undefined],
    ['ArrowUp', 's1', 'f'],
    ['ArrowUp', 'f', undefined],
    ['Home', 'h', 'f'],
    ['End', 'f', 's2']
  ])('%s auf %s setzt den Fokus auf %s', (key, at, target) => {
    const action = treeKey(press(key), rows, at, calm)
    expect(action).toEqual(target ? { kind: 'focus', key: target } : { kind: 'stay' })
  })

  it.each([
    ['ArrowRight', 'h', { kind: 'open', rows: [h], open: true }],
    ['ArrowRight', 'f', { kind: 'focus', key: 's1' }],
    ['ArrowRight', 's2', { kind: 'stay' }],
    ['ArrowLeft', 'f', { kind: 'open', rows: [f], open: false }],
    ['ArrowLeft', 's1', { kind: 'focus', key: 'f' }],
    ['ArrowLeft', 'h', { kind: 'stay' }]
  ])('%s auf %s: %j', (key, at, expected) => {
    expect(treeKey(press(key), rows, at, calm)).toEqual(expected)
  })

  it('links klappt in einer Suche nicht zu, sondern geht zur Zeile darüber', () => {
    const found = [row('top', { expanded: true }), row('f', { expanded: true, parentKey: 'top' })]
    expect(treeKey(press('ArrowLeft'), found, 'f', { searching: true, typing: false })).toEqual({
      kind: 'focus',
      key: 'top'
    })
  })

  it('Eingabe öffnet die Zeile, Schrägstrich geht in die Suche', () => {
    expect(treeKey(press('Enter'), rows, 's1', calm)).toEqual({ kind: 'activate', row: s1 })
    expect(treeKey(press('/'), rows, 's1', calm)).toEqual({ kind: 'search' })
  })

  it('Stern klappt alle zugeklappten Geschwister auf', () => {
    expect(treeKey(press('*'), rows, 'h', calm)).toEqual({ kind: 'open', rows: [h], open: true })
    expect(treeKey(press('*'), rows, 's1', calm)).toEqual({ kind: 'open', rows: [g], open: true })
  })

  it('das Menü kommt mit Kontextmenü-Taste oder Umschalt+F10', () => {
    expect(treeKey(press('ContextMenu'), rows, 's1', calm)).toEqual({ kind: 'menu', row: s1 })
    expect(treeKey(press('F10', { shiftKey: true }), rows, 's1', calm)).toEqual({ kind: 'menu', row: s1 })
    expect(treeKey(press('F10'), rows, 's1', calm)).toBeUndefined()
  })

  it('ein Buchstabe tippt, auch ein Zeichen aus mehreren Code-Einheiten', () => {
    expect(treeKey(press('a'), rows, 's1', calm)).toEqual({ kind: 'type', key: 'a' })
    expect(treeKey(press('ä'), rows, 's1', calm)).toEqual({ kind: 'type', key: 'ä' })
    expect(treeKey(press('😀'), rows, 's1', calm)).toEqual({ kind: 'type', key: '😀' })
  })

  it('ein Leerzeichen gehört nur mitten im Tippen zum Titel, sonst tut es nichts', () => {
    expect(treeKey(press(' '), rows, 's1', { searching: false, typing: true })).toEqual({ kind: 'type', key: ' ' })
    expect(treeKey(press(' '), rows, 's1', calm)).toEqual({ kind: 'stay' })
  })

  it.each([
    ['Tab', {}],
    ['F5', {}],
    ['Escape', {}],
    ['ArrowDown', { altKey: true }],
    ['ArrowDown', { ctrlKey: true }],
    ['a', { metaKey: true }],
    ['a', { isComposing: true }]
  ])('%s mit %j gehört dem Baum nicht', (key, more) => {
    expect(treeKey(press(key, more), rows, 's1', calm)).toBeUndefined()
  })

  it('ohne Zeile mit diesem Schlüssel und ohne Zeilen tut keine Taste etwas', () => {
    expect(treeKey(press('ArrowDown'), rows, 'weg', calm)).toBeUndefined()
    expect(treeKey(press('ArrowDown'), [], undefined, calm)).toBeUndefined()
  })

  it('Namen der Object-Eigenschaften sind keine Tasten', () => {
    expect(treeKey(press('constructor'), rows, 's1', calm)).toBeUndefined()
  })
})
