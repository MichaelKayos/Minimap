import { describe, expect, it } from 'vitest'
import { parseCanvas } from '@src/shared/canvas/parse'
import { serializeCanvas } from '@src/shared/canvas/serialize'
import { addStroke, moveStrokes, removeStrokes, strokesOf } from '@src/shared/canvas/strokes'
import type { CanvasDoc } from '@src/shared/canvas/model'
import { INKS, QUICK_STYLE, type Board } from '@src/shared/whiteboard/board'
import { readWhiteboard, whiteboardText } from '@src/shared/whiteboard/file'
import { STROKE_TOOLS, type Stroke } from '@src/shared/whiteboard/stroke'

const board: Board = {
  strokes: [
    { id: 's1', tool: 'pen', points: [1, 2, 30, 40], color: INKS.red, ...QUICK_STYLE },
    { id: 's2', tool: 'arrow', points: [0, 0, 50, 50], color: INKS.white, ...QUICK_STYLE }
  ],
  notes: [{ id: 'n1', x: 10, y: 20, text: 'Idee' }]
}
const page = { title: 'Sessions' }

describe('Ein Whiteboard in der Canvas-Ansicht (app-whiteboards/05)', () => {
  it('eine verschobene Notiz kommt an, Striche, Pfeile und Seite bleiben', () => {
    const written = whiteboardText(board, { page })
    const parsed = parseCanvas('text' in written ? written.text : '')
    if (!parsed.ok) throw new Error('nicht lesbar')
    const { doc } = parsed.file
    expect(doc.nodes.map(({ type }) => type)).toEqual(['text'])
    const moved = { ...parsed.file, doc: { ...doc, nodes: doc.nodes.map((node) => ({ ...node, x: 99 })) } }
    expect(readWhiteboard(serializeCanvas(moved))).toEqual({
      board: { ...board, notes: [{ ...board.notes[0], x: 99 }] },
      page
    })
  })
})

describe('Hin und her zwischen Editor und schnellem Zeichnen (whiteboards, Regeln für Schritt 2)', () => {
  const read = (text: string): CanvasDoc => {
    const parsed = parseCanvas(text)
    if (!parsed.ok) throw new Error(parsed.reason)
    return parsed.file.doc
  }
  const open = (text: string): Board => {
    const found = readWhiteboard(text)
    if ('reason' in found) throw new Error(found.reason)
    return found.board
  }
  const save = (next: Board, current?: string): string => {
    const written = whiteboardText(next, { current })
    if ('reason' in written) throw new Error(written.reason)
    return written.text
  }
  const written = (doc: CanvasDoc): string =>
    serializeCanvas({
      doc,
      layout: { style: 'obsidian', indent: '\t', newline: '\n', finalNewline: false, hadNodes: true, hadEdges: true }
    })
  const styles = [
    { width: 4, opacity: 100, tip: 'round' },
    { width: 6, opacity: 90, tip: 'chisel' },
    { width: 12, opacity: 80, tip: 'taper' },
    { width: 22, opacity: 42, tip: 'flat' }
  ] as const
  const foreign = [{ id: 'x', tool: 'lasso', points: [1.23, 2, 3, 4], color: 'red', druck: [1] }, { id: 'y' }, 7]
  const drawn = (): CanvasDoc =>
    STROKE_TOOLS.reduce<CanvasDoc>(
      (doc, tool, at) => addStroke(doc, { tool, points: [0.12, at, 50, 60], color: '#ffd15c', ...styles[at]! }).doc,
      {
        nodes: [{ id: 'k', type: 'file', x: 0, y: 0, width: 9, height: 9, file: 'README.md', fremd: 1 }],
        edges: [],
        metadata: { minimap: { version: 1, zukunft: [1], strokes: foreign } }
      }
    )

  it('beide Seiten sehen dieselben Striche', () => {
    const doc = drawn()
    expect(open(written(doc)).strokes).toEqual(strokesOf(doc))
    expect(strokesOf(read(save(board)))).toEqual(board.strokes)
  })

  it('schnell geöffnet und mit einer neuen Notiz gespeichert, bleiben alle Striche des Editors gleich', () => {
    const doc = drawn()
    const text = written(doc)
    const next = open(text)
    const after = read(save({ ...next, notes: board.notes }, text))
    expect(after.metadata).toEqual(doc.metadata)
    expect(after.nodes[0]).toEqual(doc.nodes[0])
  })

  it('wird die Datei neu angelegt, behält jeder Strich Werkzeug und Stil', () => {
    const before = open(written(drawn())).strokes
    const plain = ({ tool, width, opacity, tip, color, points }: Stroke) => ({
      tool,
      width,
      opacity,
      tip,
      color,
      points
    })
    const again = strokesOf(read(save({ strokes: before, notes: [] })))
    expect(again.map(plain)).toEqual(
      before.map((stroke) => ({ ...plain(stroke), points: stroke.id === 'x' ? [1.2, 2, 3, 4] : stroke.points }))
    )
  })

  it('ein im Editor geleertes Board öffnet sich schnell, ein verschobener Pfeil steht am neuen Ort', () => {
    const doc = read(save(board))
    const ids = strokesOf(doc).map(({ id }) => id)
    const moved = open(written(moveStrokes(doc, ['s2'], 5, 5))).strokes[1]
    expect(moved).toEqual({ ...board.strokes[1], points: [5, 5, 55, 55] })
    const empty = written(removeStrokes({ ...doc, nodes: [] }, ids))
    expect(empty).not.toContain('minimap')
    expect(open(empty)).toEqual({ strokes: [], notes: [] })
  })
})
