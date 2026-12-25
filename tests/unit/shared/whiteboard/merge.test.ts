import { describe, expect, it } from 'vitest'
import { emptyBoard, rebased, type Board, type Note } from '@src/shared/whiteboard/board'
import { readWhiteboard, whiteboardText } from '@src/shared/whiteboard/file'
import { mergedText } from '@src/shared/whiteboard/merge'
import type { Stroke } from '@src/shared/whiteboard/stroke'

const stroke = (id: string, points = [0, 0, 9, 9]): Stroke => ({ id, points, width: 4, opacity: 100, tip: 'round' })
const note = (id: string, more: Partial<Note> = {}): Note => ({ id, x: 10, y: 20, text: id, ...more })
const base: Board = { strokes: [stroke('s1'), stroke('s2')], notes: [note('n1'), note('n2')] }

interface Raw {
  nodes: Record<string, unknown>[]
  edges: Record<string, unknown>[]
  metadata: { minimap: { version: number; strokes: Record<string, unknown>[] } }
}
/** Die Datei mit `base`, danach außen geändert. */
function outside(edit: (raw: Raw) => void = () => {}): string {
  const written = whiteboardText(base)
  if ('reason' in written) throw new Error(written.reason)
  const raw = JSON.parse(written.text) as Raw
  edit(raw)
  return JSON.stringify(raw)
}
/** Was nach dem Zusammenführen in der Datei steht; ein Grund lässt den Test scheitern. */
function merge(mine: Board, current: string, overwrite = false): Raw {
  const next = mergedText(mine, { base, current, overwrite })
  if ('reason' in next) throw new Error(next.reason)
  expect(readWhiteboard(next.text)).toMatchObject({ board: next.board })
  return JSON.parse(next.text) as Raw
}
const ids = (list: Record<string, unknown>[]) => list.map(({ id }) => id)

describe('Drei Stände eines Whiteboards', () => {
  it('Neues von beiden Seiten bleibt, samt Kante und Karte des Editors', () => {
    const current = outside((raw) => {
      raw.metadata.minimap.strokes.push({ id: 'fremd', points: [1, 1], eigen: true })
      raw.nodes.push(
        { ...raw.nodes[0], id: 'n3', text: 'außen' },
        { id: 'k', type: 'group', x: 0, y: 0, width: 9, height: 9 }
      )
      raw.edges.push({ id: 'e', fromNode: 'n1', toNode: 'n3' })
    })
    const mine = { strokes: [...base.strokes, stroke('neu')], notes: [...base.notes, note('n4')] }
    const raw = merge(mine, current)
    expect(ids(raw.metadata.minimap.strokes)).toEqual(['s1', 's2', 'fremd', 'neu'])
    expect(raw.metadata.minimap.strokes[2]).toEqual({ id: 'fremd', points: [1, 1], eigen: true })
    expect(ids(raw.nodes)).toEqual(['n1', 'n2', 'n3', 'k', 'n4'])
    expect(ids(raw.edges)).toEqual(['e'])
  })

  it('außen Verschobenes bleibt dort, auch wenn ich denselben Text ändere', () => {
    const current = outside((raw) => {
      raw.nodes[0]!['x'] = 500
      raw.nodes[1]!['x'] = 600
    })
    const mine = { ...base, notes: [note('n1', { text: 'neu' }), note('n2')] }
    expect(merge(mine, current).nodes).toMatchObject([
      { id: 'n1', x: 500, text: 'neu' },
      { id: 'n2', x: 600 }
    ])
  })

  it('gelöscht wird nur, was in der Grundlage stand; mit der Notiz geht ihre Kante', () => {
    const current = outside((raw) => {
      raw.edges.push({ id: 'e1', fromNode: 'n1', toNode: 'n2' }, { id: 'e2', fromNode: 'n2', toNode: 'n3' })
      raw.nodes.push({ ...raw.nodes[0], id: 'n3' })
    })
    const raw = merge({ strokes: [base.strokes[1]!], notes: [base.notes[1]!] }, current)
    expect(ids(raw.metadata.minimap.strokes)).toEqual(['s2'])
    expect(ids(raw.nodes)).toEqual(['n2', 'n3'])
    expect(ids(raw.edges)).toEqual(['e2'])
  })

  it('außen Gelöschtes bleibt gelöscht, solange ich es nicht geändert habe', () => {
    const current = outside((raw) => {
      raw.nodes = []
      raw.metadata.minimap.strokes.shift()
    })
    const mine = { strokes: [...base.strokes, stroke('neu')], notes: [note('n1', { text: 'neu' }), note('n2')] }
    const raw = merge(mine, current)
    expect(ids(raw.metadata.minimap.strokes)).toEqual(['s2', 'neu'])
    expect(raw.nodes).toMatchObject([{ id: 'n1', text: 'neu' }])
  })

  it('hier gelöscht, außen geändert: Die Änderung bleibt samt Kante, wie im Editor', () => {
    const current = outside((raw) => {
      raw.nodes[0]!['x'] = 500
      raw.metadata.minimap.strokes[0]!['points'] = [50, 50, 60, 60]
      raw.edges.push({ id: 'e', fromNode: 'n1', toNode: 'n2' })
    })
    const raw = merge({ strokes: [], notes: [base.notes[1]!] }, current)
    expect(ids(raw.metadata.minimap.strokes)).toEqual(['s1'])
    expect(ids(raw.nodes)).toEqual(['n1', 'n2'])
    expect(ids(raw.edges)).toEqual(['e'])
  })

  it('dasselbe Feld beiderseits geändert: erst die Frage, „Überschreiben“ gilt nur diesem Feld', () => {
    const current = outside((raw) => {
      raw.nodes[0]!['text'] = 'außen'
      raw.nodes[0]!['x'] = 500
      raw.nodes[1]!['text'] = 'auch außen'
    })
    const mine = { ...base, notes: [note('n1', { text: 'hier' }), note('n2')] }
    expect(mergedText(mine, { base, current })).toEqual({ reason: 'changed' })
    expect(merge(mine, current, true).nodes).toMatchObject([
      { id: 'n1', x: 500, text: 'hier' },
      { id: 'n2', text: 'auch außen' }
    ])
  })

  it('die Rundung der Datei ist keine Änderung von außen', () => {
    const fine: Board = { strokes: [stroke('s1', [0.123, 1.456])], notes: [note('n1', { x: 1.4 })] }
    const written = whiteboardText(fine)
    if ('reason' in written) throw new Error(written.reason)
    const next = mergedText(emptyBoard, { base: fine, current: written.text })
    expect(next).toMatchObject({ board: emptyBoard })
  })

  it('unlesbar fragt nach, eine neuere Fassung bleibt geschützt', () => {
    expect(mergedText(base, { base, current: '{' })).toEqual({ reason: 'changed' })
    const newer = outside((raw) => (raw.metadata.minimap.version = 2))
    expect(mergedText(base, { base, current: newer })).toEqual({ reason: 'newer-version' })
  })
})

describe('Weitergezeichnet, während geschrieben wurde', () => {
  it('behält beides: was außen dazukam und was seit dem Absenden geschah', () => {
    const merged: Board = {
      strokes: [stroke('s1'), stroke('s2'), stroke('fremd')],
      notes: [note('n1', { x: 500 }), note('n3')]
    }
    const now: Board = { strokes: [base.strokes[0]!, stroke('neu')], notes: [note('n1', { text: 'neu' }), note('n2')] }
    expect(rebased(merged, { from: base, to: now })).toEqual({
      strokes: [stroke('s1'), stroke('fremd'), stroke('neu')],
      notes: [note('n1', { x: 500, text: 'neu' }), note('n3')]
    })
  })

  it('außen gelöscht, seit dem Absenden geändert: Die Änderung bleibt', () => {
    const now: Board = { ...base, notes: [base.notes[0]!, note('n2', { text: 'neu' })] }
    expect(rebased(emptyBoard, { from: base, to: now })).toEqual({ strokes: [], notes: [note('n2', { text: 'neu' })] })
  })

  it('ohne Änderung ist es der zusammengeführte Stand selbst', () => {
    expect(rebased(emptyBoard, { from: base, to: base })).toBe(emptyBoard)
  })
})
