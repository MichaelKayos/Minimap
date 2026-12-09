import { describe, expect, it } from 'vitest'
import { gridKeyOf, isGridKey, nextTile, type Box } from '../../../../../src/renderer/src/sessions/grid-navigation'

/** Zwei Spalten, 100 breit, 50 hoch, 10 Abstand. */
function grid(count: number, columns = 2): Box[] {
  return Array.from({ length: count }, (_, index) => ({
    left: (index % columns) * 110,
    top: Math.floor(index / columns) * 60,
    width: 100,
    height: 50
  }))
}

describe('nextTile', () => {
  it('geht links und rechts in Lesefolge, auch über das Zeilenende', () => {
    expect(nextTile(grid(4), 1, 'ArrowRight')).toBe(2)
    expect(nextTile(grid(4), 2, 'ArrowLeft')).toBe(1)
    expect(nextTile(grid(4), 0, 'ArrowLeft')).toBeUndefined()
    expect(nextTile(grid(4), 3, 'ArrowRight')).toBeUndefined()
  })

  it('bleibt oben und unten in der Spalte', () => {
    expect(nextTile(grid(6), 1, 'ArrowDown')).toBe(3)
    expect(nextTile(grid(6), 5, 'ArrowUp')).toBe(3)
    expect(nextTile(grid(6), 0, 'ArrowUp')).toBeUndefined()
  })

  it('nimmt unten die nächste Kachel, wenn die letzte Zeile kürzer ist', () => {
    expect(nextTile(grid(3), 1, 'ArrowDown')).toBe(2)
    expect(nextTile(grid(3), 2, 'ArrowDown')).toBeUndefined()
  })

  it('springt mit Pos1 und Ende an Anfang und Ende', () => {
    expect(nextTile(grid(5), 3, 'Home')).toBe(0)
    expect(nextTile(grid(5), 1, 'End')).toBe(4)
    expect(nextTile([], 0, 'End')).toBeUndefined()
  })

  it('geht in einer Spalte oben und unten wie links und rechts', () => {
    expect(nextTile(grid(3, 1), 0, 'ArrowDown')).toBe(1)
    expect(nextTile(grid(3, 1), 2, 'ArrowUp')).toBe(1)
  })
})

describe('isGridKey', () => {
  it('kennt nur Pfeile, Pos1 und Ende', () => {
    expect(isGridKey('ArrowDown')).toBe(true)
    expect(isGridKey('End')).toBe(true)
    expect(isGridKey('Enter')).toBe(false)
  })
})

describe('gridKeyOf', () => {
  const plain = { altKey: false, ctrlKey: false, metaKey: false, shiftKey: false }
  it('nimmt Pfeile, Pos1 und Ende ohne Zusatztaste', () => {
    expect(gridKeyOf({ ...plain, key: 'ArrowRight' })).toBe('ArrowRight')
    expect(gridKeyOf({ ...plain, key: 'End' })).toBe('End')
    expect(gridKeyOf({ ...plain, key: 'Enter' })).toBeUndefined()
  })

  it('mit Umschalt, Alt, Strg oder Cmd geschieht nichts', () => {
    for (const modifier of ['shiftKey', 'altKey', 'ctrlKey', 'metaKey'] as const) {
      expect(gridKeyOf({ ...plain, [modifier]: true, key: 'ArrowRight' })).toBeUndefined()
    }
  })
})
