import { describe, expect, it } from 'vitest'
import { slotOwners } from '../../../../../src/renderer/src/shell/pane-slots'
import { byAge, inScope, paneIdOf, paneNumber, PANE_ID } from '../../../../../src/shared/pane'

describe('slotOwners: Wer den Slot eines Feldes räumt (app-rahmen/46)', () => {
  it('die alte Ansicht geht zuerst: Sie räumt, die neue nimmt den Slot danach', () => {
    const slots = slotOwners()
    const old = {}
    const fresh = {}
    slots.claim('p2', old)
    expect(slots.release('p2', old)).toBe(true)
    slots.claim('p2', fresh)
    expect(slots.release('p2', fresh)).toBe(true)
  })

  it('die neue Ansicht kommt zuerst: Die alte räumt nicht, der Wächter der neuen bleibt', () => {
    const slots = slotOwners()
    const old = {}
    const fresh = {}
    slots.claim('p2', old)
    slots.claim('p2', fresh)
    expect(slots.release('p2', old)).toBe(false)
    expect(slots.release('p2', fresh)).toBe(true)
  })

  it('jedes Feld hat seinen eigenen Slot', () => {
    const slots = slotOwners()
    const one = {}
    slots.claim('p1', one)
    expect(slots.release('p2', one)).toBe(false)
    expect(slots.release('p1', one)).toBe(true)
    expect(slots.release('p1', one)).toBe(false)
  })
})

describe('Feld-IDs', () => {
  it('fortlaufend, nach dem Entstehen geordnet', () => {
    expect(paneIdOf(3)).toBe('p3')
    expect(paneNumber('p12')).toBe(12)
    expect(['p10', 'p2', 'p1'].toSorted(byAge)).toEqual(['p1', 'p2', 'p10'])
    expect(PANE_ID.test(paneIdOf(1))).toBe(true)
  })

  it('der Bereich einer Rückfrage: alle eingetragenen oder die genannten, das älteste zuerst', () => {
    expect(inScope(['p3', 'p1'], 'all')).toEqual(['p1', 'p3'])
    expect(inScope(['p3', 'p1'], ['p2'])).toEqual(['p2'])
    expect(inScope([], [])).toEqual([])
  })
})
