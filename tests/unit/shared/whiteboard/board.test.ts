import { describe, expect, it } from 'vitest'
import {
  emptyBoard,
  isEmpty,
  QUICK_STYLE,
  withNote,
  withNoteChange,
  withoutNote,
  withStroke
} from '@src/shared/whiteboard/board'

const stroke = { tool: 'pen', points: [0, 0, 10, 10], color: '#fff', ...QUICK_STYLE } as const

describe('Whiteboard: Striche', () => {
  it('ein neuer Strich steht oben, das alte Whiteboard bleibt unverändert', () => {
    const before = withStroke(emptyBoard, { ...stroke, points: [...stroke.points] })
    const after = withStroke(before, { tool: 'arrow', points: [1, 2, 30, 40], color: '#000', ...QUICK_STYLE })
    expect(before.strokes).toHaveLength(1)
    expect(after.strokes.map(({ tool }) => tool)).toEqual(['pen', 'arrow'])
    expect(after.strokes[0]).toBe(before.strokes[0])
  })

  it('jeder Strich hat eine eigene ID wie die Knoten einer Canvas', () => {
    const board = withStroke(withStroke(emptyBoard, { ...stroke, points: [0, 0] }), { ...stroke, points: [0, 0] })
    const ids = board.strokes.map(({ id }) => id)
    expect(new Set(ids).size).toBe(2)
    expect(ids[0]).toMatch(/^[0-9a-f]{16}$/)
  })

  it('leer ist es nur ohne Striche und Notizen', () => {
    expect(isEmpty(emptyBoard)).toBe(true)
    expect(isEmpty(withStroke(emptyBoard, { ...stroke, points: [0, 0] }))).toBe(false)
    expect(isEmpty(withNote(emptyBoard, { x: 0, y: 0, text: 'a' }))).toBe(false)
  })
})

describe('Whiteboard: Notizen', () => {
  const one = withNote(emptyBoard, { x: 1, y: 2, text: 'a' })
  const two = withNote(one, { x: 3, y: 4, text: 'b' })
  const [first, second] = two.notes

  it('eine neue steht oben und hat eine eigene ID', () => {
    expect(one.notes).toHaveLength(1)
    expect(first).toBe(one.notes[0])
    expect(second).toEqual({ id: expect.stringMatching(/^[0-9a-f]{16}$/), x: 3, y: 4, text: 'b' })
    expect(second!.id).not.toBe(first!.id)
  })

  it('Ändern und Löschen treffen nur die eine', () => {
    expect(withNoteChange(two, first!.id, { x: 9 }).notes).toEqual([{ ...first, x: 9 }, second])
    expect(withoutNote(two, first!.id).notes).toEqual([second])
  })
})
