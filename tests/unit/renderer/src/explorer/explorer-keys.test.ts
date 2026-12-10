import { describe, expect, it } from 'vitest'
import { siblingPlaces, treeMove, type TreeRow } from '../../../../../src/renderer/src/explorer/explorer-keys'
import { isMoveKey } from '../../../../../src/renderer/src/explorer/explorer-navigation'

/** a/ (offen) mit a/b.md und einem Hinweis, c/ (zu), d.md */
const rows: TreeRow[] = [
  { kind: 'folder', path: 'a', depth: 0, expandable: true, expanded: true },
  { kind: 'file', path: 'a/b.md', depth: 1, expandable: false, expanded: false },
  { kind: 'folder', path: 'a/leer', depth: 1, expandable: true, expanded: true },
  { kind: 'note', path: 'a/leer', depth: 2 },
  { kind: 'folder', path: 'c', depth: 0, expandable: true, expanded: false },
  { kind: 'file', path: 'd.md', depth: 0, expandable: false, expanded: false }
]

describe('Tasten im Datei-Baum', () => {
  it('bewegt mit Pfeilen, Pos1, Ende und Seiten, in Richtung des nächsten Eintrags', () => {
    expect(treeMove('ArrowDown', rows, 1, 3)).toEqual({ kind: 'move', index: 2, step: 1 })
    expect(treeMove('ArrowUp', rows, 1, 3)).toEqual({ kind: 'move', index: 0, step: -1 })
    expect(treeMove('Home', rows, 4, 3)).toEqual({ kind: 'move', index: 0, step: 1 })
    expect(treeMove('End', rows, 1, 3)).toEqual({ kind: 'move', index: 5, step: -1 })
    expect(treeMove('PageDown', rows, 1, 3)).toEqual({ kind: 'move', index: 4, step: -1 })
    expect(treeMove('PageDown', rows, 4, 3)).toEqual({ kind: 'move', index: 5, step: -1 })
    expect(treeMove('PageUp', rows, 4, 3)).toEqual({ kind: 'move', index: 1, step: 1 })
    expect(treeMove('PageUp', rows, 1, 3)).toEqual({ kind: 'move', index: 0, step: 1 })
  })

  it('rechts klappt auf, sonst geht es in den Ordner, nie auf einen Hinweis', () => {
    expect(treeMove('ArrowRight', rows, 4, 3)).toEqual({ kind: 'toggle' })
    expect(treeMove('ArrowRight', rows, 0, 3)).toEqual({ kind: 'move', index: 1, step: 1 })
    expect(treeMove('ArrowRight', rows, 2, 3)).toEqual({ kind: 'stay' })
    expect(treeMove('ArrowRight', rows, 5, 3)).toEqual({ kind: 'stay' })
  })

  it('links klappt zu, sonst geht es zum Ordner darüber, auf oberster Ebene nirgends', () => {
    expect(treeMove('ArrowLeft', rows, 0, 3)).toEqual({ kind: 'toggle' })
    expect(treeMove('ArrowLeft', rows, 1, 3)).toEqual({ kind: 'move', index: 0, step: -1 })
    expect(treeMove('ArrowLeft', rows, 4, 3)).toEqual({ kind: 'stay' })
    expect(treeMove('ArrowLeft', rows, 5, 3)).toEqual({ kind: 'stay' })
  })

  it('andere Tasten bewegen nichts; nur die Bewegungen erweitern mit Umschalt die Auswahl', () => {
    for (const key of [' ', 'Enter', 'Escape', 'F10', 'a', 'toString'])
      expect(treeMove(key, rows, 1, 3)).toBeUndefined()
    expect(treeMove('ArrowDown', rows, 9, 3)).toBeUndefined()
    expect(['PageDown', 'PageUp', 'ArrowDown', 'ArrowUp', 'Home', 'End'].every(isMoveKey)).toBe(true)
    expect(['ArrowLeft', 'ArrowRight', ' ', 'Enter', 'a', 'constructor'].some(isMoveKey)).toBe(false)
  })
})

describe('siblingPlaces', () => {
  it('zählt je Ordner die Geschwister im ganzen Baum und überspringt Hinweise', () => {
    const rows = [
      { kind: 'folder', depth: 0 },
      { kind: 'file', depth: 1 },
      { kind: 'folder', depth: 1 },
      { kind: 'note', depth: 2 },
      { kind: 'file', depth: 1 },
      { kind: 'file', depth: 0 }
    ]
    expect(siblingPlaces(rows)).toEqual([
      { position: 1, size: 2 },
      { position: 1, size: 3 },
      { position: 2, size: 3 },
      undefined,
      { position: 3, size: 3 },
      { position: 2, size: 2 }
    ])
  })

  it('beginnt unter einem zweiten Ordner derselben Tiefe wieder bei 1', () => {
    const rows = [
      { kind: 'folder', depth: 0 },
      { kind: 'file', depth: 1 },
      { kind: 'folder', depth: 0 },
      { kind: 'file', depth: 1 },
      { kind: 'file', depth: 1 }
    ]
    expect(siblingPlaces(rows).map((place) => place && `${place.position}/${place.size}`)).toEqual([
      '1/2',
      '1/1',
      '2/2',
      '1/2',
      '2/2'
    ])
  })
})
