import { describe, expect, it } from 'vitest'
import { draggedOver } from '@src/renderer/src/workflow/reorder'

describe('draggedOver: wohin die gezogene Karte rückt (Grenze ist die Mitte der Karte darunter)', () => {
  const list = ['a', 'b', 'c', 'd']

  it('rückt nach unten erst, wenn die Maus in der unteren Hälfte der Karte darunter ist', () => {
    expect(draggedOver(list, 'a', 'c', false)).toBeUndefined()
    expect(draggedOver(list, 'a', 'c', true)).toEqual(['b', 'c', 'a', 'd'])
  })

  it('rückt nach oben erst, wenn die Maus in der oberen Hälfte der Karte darüber ist', () => {
    expect(draggedOver(list, 'd', 'b', true)).toBeUndefined()
    expect(draggedOver(list, 'd', 'b', false)).toEqual(['a', 'd', 'b', 'c'])
  })

  it('bleibt über sich selbst und über Karten, die nicht zur Liste gehören', () => {
    expect(draggedOver(list, 'b', 'b', true)).toBeUndefined()
    expect(draggedOver(list, 'b', 'fremd', true)).toBeUndefined()
    expect(draggedOver(list, 'fremd', 'b', true)).toBeUndefined()
  })
})
