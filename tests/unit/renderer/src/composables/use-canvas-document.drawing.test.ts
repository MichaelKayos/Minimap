import { describe, expect, it } from 'vitest'
import type { CanvasDoc } from '@src/shared/canvas/model'
import { addStroke, removeStrokes, strokesOf } from '@src/shared/canvas/strokes'
import { doc, node, patch, setup, state } from './use-canvas-document.testutil'

const pen = { tool: 'pen' as const, color: '#97baff', width: 4, opacity: 100, tip: 'round' as const }
const newer = (): CanvasDoc => ({ ...doc(node('a')), metadata: { minimap: { version: 99, strokes: [] } } })

describe('Striche im Dokument einer Canvas (whiteboard-canvas/03)', () => {
  it('nimmt Zeichnen und Radieren je als einen Schritt zurück und stellt sie wieder her', async () => {
    const { canvas, advance, written } = setup(doc(node('a')))
    canvas.apply((d) => addStroke(d, { ...pen, points: [0, 0, 5, 5] }).doc)
    canvas.apply((d) => addStroke(d, { ...pen, points: [9, 9, 1, 1], tip: 'chisel', opacity: 40 }).doc)
    const both = strokesOf(canvas.doc.value ?? doc())
    canvas.apply((d) =>
      removeStrokes(
        d,
        both.map((s) => s.id)
      )
    )
    expect(strokesOf(canvas.doc.value ?? doc())).toEqual([])
    canvas.undo()
    expect(strokesOf(canvas.doc.value ?? doc())).toEqual(both)
    canvas.undo()
    expect(strokesOf(canvas.doc.value ?? doc())).toEqual(both.slice(0, 1))
    canvas.redo()
    expect(strokesOf(canvas.doc.value ?? doc())).toEqual(both)
    await advance(1000)
    expect(strokesOf(written(0))).toEqual(both)
  })

  it('öffnet eine neuere Erweiterung nur zum Ansehen und schreibt nie', async () => {
    const { canvas, calls, advance } = setup(newer())
    expect(canvas.mode.value).toBe('readOnly')
    expect(canvas.canEdit.value).toBe(false)
    expect(canvas.notice.value).toEqual({ kind: 'newerFormat' })
    canvas.apply(patch('a', { x: 10 }))
    await advance(2000)
    expect(calls).toEqual([])
  })

  it('schützt auch, wenn die neuere Erweiterung erst später von außen kommt', async () => {
    const { canvas, calls, advance } = setup(doc(node('a')))
    canvas.receive(state(newer(), 'h2'))
    expect(canvas.mode.value).toBe('readOnly')
    await advance(2000)
    expect(calls).toEqual([])
    canvas.receive(state(doc(node('a')), 'h3'))
    expect(canvas.mode.value).toBe('edit')
    expect(canvas.notice.value).toBeUndefined()
  })
})
