import { describe, expect, it } from 'vitest'
import { mergeCanvas } from '@src/shared/canvas/merge'
import type { CanvasDoc } from '@src/shared/canvas/model'
import { addStroke, moveStrokes, removeStrokes, strokesOf, type StrokeInput } from '@src/shared/canvas/strokes'

const pen: StrokeInput = { points: [0, 0, 10, 10], tool: 'pen', color: '#97baff', width: 4, opacity: 100, tip: 'round' }
const empty: CanvasDoc = { nodes: [], edges: [] }
const withStrokes = (strokes: unknown[], extra: Record<string, unknown> = {}): CanvasDoc => ({
  ...empty,
  metadata: { minimap: { version: 1, strokes, ...extra } }
})

describe('Freihandstriche (whiteboard-canvas/03, Entscheidung 41)', () => {
  it('legt einen Strich mit eigenem Stil an', () => {
    const { doc, id } = addStroke(empty, { ...pen, points: [0.123, 1.06, 5.55, 7] })
    expect(id).toMatch(/^[0-9a-f]{16}$/)
    expect(strokesOf(doc)).toEqual([
      { id, points: [0.1, 1.1, 5.6, 7], tool: 'pen', color: '#97baff', width: 4, opacity: 100, tip: 'round' }
    ])
    expect(empty.metadata).toBeUndefined()
  })

  it('hält Dicke und Deckkraft in ihren Grenzen', () => {
    const { doc } = addStroke(empty, { ...pen, width: 80, opacity: 3 })
    expect(strokesOf(doc)[0]).toMatchObject({ width: 32, opacity: 10 })
  })

  it('legt keinen Strich ohne Punkt oder in einer neueren Erweiterung an', () => {
    expect(addStroke(empty, { ...pen, points: [] })).toEqual({ doc: empty, id: undefined })
    const newer: CanvasDoc = { ...empty, metadata: { minimap: { version: 2 } } }
    expect(addStroke(newer, pen).doc).toBe(newer)
  })

  it('zeigt ältere Striche ohne Stil mit dem Standard und übergeht unlesbare', () => {
    const doc = withStrokes([
      { id: 'alt', points: [1, 2, 3, 4, 5] },
      { id: 'x' },
      'kaputt',
      { id: 'f', points: [1, 2], tip: 'neu' }
    ])
    expect(strokesOf(doc)).toEqual([
      { id: 'alt', points: [1, 2, 3, 4], tool: undefined, color: undefined, width: 2, opacity: 100, tip: 'round' },
      { id: 'f', points: [1, 2], tool: undefined, color: undefined, width: 2, opacity: 100, tip: 'round' }
    ])
  })

  it('entfernt ganze Striche und lässt Unlesbares und fremde Felder stehen', () => {
    const doc = withStrokes([{ id: 'a', points: [0, 0], druck: [1] }, 'kaputt', { id: 'b', points: [1, 1] }], { z: 1 })
    expect(removeStrokes(doc, ['b']).metadata).toEqual({
      minimap: { version: 1, strokes: [{ id: 'a', points: [0, 0], druck: [1] }, 'kaputt'], z: 1 }
    })
    expect(removeStrokes(doc, ['nicht da'])).toBe(doc)
    // Der letzte Strich fort: Die Liste fällt weg, der Rest der Erweiterung bleibt.
    expect(removeStrokes(withStrokes([{ id: 'a', points: [0, 0] }], { z: 1 }), ['a']).metadata).toEqual({
      minimap: { version: 1, z: 1 }
    })
  })

  it('verschiebt nur die gewählten Striche', () => {
    const doc = withStrokes([
      { id: 'a', points: [0, 0, 10, 10], color: 'red' },
      { id: 'b', points: [5, 5] }
    ])
    const moved = moveStrokes(doc, ['a'], 2.04, -3)
    expect(strokesOf(moved).map((s) => s.points)).toEqual([
      [2, -3, 12, 7],
      [5, 5]
    ])
    expect(moveStrokes(doc, ['zz'], 1, 1)).toBe(doc)
  })
})

describe('Zusammenführen und Rückgängig mit Strichen', () => {
  it('behält Striche, die beide Seiten zugleich gezeichnet haben', () => {
    const base = withStrokes([{ id: 'a', points: [0, 0] }])
    const mine = withStrokes([
      { id: 'a', points: [0, 0] },
      { id: 'm', points: [1, 1] }
    ])
    const theirs = withStrokes(
      [
        { id: 'a', points: [0, 0] },
        { id: 't', points: [2, 2] }
      ],
      { neu: 1 }
    )
    const ids = strokesOf(mergeCanvas(base, mine, theirs).doc).map((s) => s.id)
    expect(ids).toEqual(['a', 't', 'm'])
    expect(mergeCanvas(base, mine, theirs).doc.metadata?.['minimap']).toMatchObject({ neu: 1 })
  })

  it('nimmt beim Rückgängig nur den eigenen Strich zurück', () => {
    const before = withStrokes([{ id: 'a', points: [0, 0] }])
    const after = withStrokes([
      { id: 'a', points: [0, 0] },
      { id: 'b', points: [1, 1] }
    ])
    // Seither kam von außen ein Strich dazu.
    const now = withStrokes([
      { id: 'a', points: [0, 0] },
      { id: 'b', points: [1, 1] },
      { id: 'c', points: [2, 2] }
    ])
    expect(strokesOf(mergeCanvas(after, before, now).doc).map((s) => s.id)).toEqual(['a', 'c'])
  })

  it('behält beim Rückgängig des ersten Strichs einen Strich von außen', () => {
    const before = empty
    const after = withStrokes([{ id: 'a', points: [0, 0] }])
    const now = withStrokes([{ id: 'a', points: [0, 0] }, { id: 'c', points: [2, 2] }, 'roh'])
    const undone = mergeCanvas(after, before, now).doc
    expect(strokesOf(undone).map((s) => s.id)).toEqual(['c'])
    expect(undone.metadata?.['minimap']).toMatchObject({ strokes: [{ id: 'c' }, 'roh'] })
  })

  it('stellt entfernte Striche mit ihrem Stil wieder her', () => {
    const drawn = addStroke(empty, { ...pen, tip: 'chisel', opacity: 40 }).doc
    const erased = removeStrokes(
      drawn,
      strokesOf(drawn).map((s) => s.id)
    )
    expect(mergeCanvas(erased, drawn, erased).doc).toEqual(drawn)
  })
})
