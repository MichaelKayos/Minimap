import { describe, expect, it, vi } from 'vitest'
import { focusNextEntry, nextEntryIndex } from '@src/renderer/src/menus/roving-focus'

describe('nextEntryIndex', () => {
  it('geht mit den Pfeilen um einen Eintrag weiter', () => {
    expect(nextEntryIndex('ArrowDown', 1, 4)).toBe(2)
    expect(nextEntryIndex('ArrowUp', 2, 4)).toBe(1)
  })

  it('bleibt an den Enden stehen', () => {
    expect(nextEntryIndex('ArrowDown', 3, 4)).toBe(3)
    expect(nextEntryIndex('ArrowUp', 0, 4)).toBe(0)
  })

  it('springt mit Pos1 und Ende an die Enden', () => {
    expect(nextEntryIndex('Home', 2, 4)).toBe(0)
    expect(nextEntryIndex('End', 1, 4)).toBe(3)
  })

  it('lässt andere Tasten und einen Fokus außerhalb der Liste unberührt', () => {
    expect(nextEntryIndex('Tab', 1, 4)).toBeUndefined()
    expect(nextEntryIndex('Delete', 1, 4)).toBeUndefined()
    expect(nextEntryIndex('ArrowDown', -1, 4)).toBeUndefined()
  })
})

describe('nextEntryIndex reihum (Ribbon)', () => {
  it('hoch und runter reihum, Pos1 und Ende an die Ränder', () => {
    expect(nextEntryIndex('ArrowDown', 0, 10, true)).toBe(1)
    expect(nextEntryIndex('ArrowDown', 9, 10, true)).toBe(0)
    expect(nextEntryIndex('ArrowUp', 0, 10, true)).toBe(9)
    expect(nextEntryIndex('Home', 5, 10, true)).toBe(0)
    expect(nextEntryIndex('End', 5, 10, true)).toBe(9)
    expect(nextEntryIndex('ArrowLeft', 5, 10, true)).toBeUndefined()
  })

  it('kennt in einer leeren Liste kein Ziel', () => {
    expect(nextEntryIndex('ArrowDown', 0, 0, true)).toBeUndefined()
  })
})

describe('focusNextEntry', () => {
  const entries = () => [0, 1, 2].map(() => ({ focus: vi.fn() }) as unknown as HTMLElement)
  const key = (name: string) => ({ key: name, preventDefault: vi.fn() }) as unknown as KeyboardEvent

  it('gibt den Fokus weiter und verhindert die Vorgabe der Taste', () => {
    const list = entries()
    const event = key('ArrowDown')
    focusNextEntry(event, list, list[1]!)
    expect(list[2]!.focus).toHaveBeenCalled()
    expect(event.preventDefault).toHaveBeenCalled()
  })

  it('lässt fremde Tasten und Elemente außerhalb der Liste unberührt', () => {
    const list = entries()
    const event = key('Enter')
    focusNextEntry(event, list, list[0]!)
    focusNextEntry(key('ArrowDown'), list, {} as HTMLElement)
    expect(event.preventDefault).not.toHaveBeenCalled()
    expect(list.some((entry) => vi.mocked(entry.focus).mock.calls.length)).toBe(false)
  })

  it('läuft mit wrap vom letzten zum ersten', () => {
    const list = entries()
    focusNextEntry(key('ArrowDown'), list, list[2]!, true)
    expect(list[0]!.focus).toHaveBeenCalled()
  })
})
