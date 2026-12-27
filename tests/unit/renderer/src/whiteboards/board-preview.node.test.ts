import { describe, expect, it } from 'vitest'
import {
  boardPreview,
  fitLabel,
  PREVIEW_HEIGHT,
  PREVIEW_WIDTH,
  type BoardPreview
} from '@src/renderer/src/whiteboards/board-preview'

/** Die Vorschau einer Kachel aus dem gelesenen Stand (whiteboards/03). */

const text = (doc: unknown) => ({ kind: 'text', text: JSON.stringify(doc), hash: 'h' }) as const

const node = (id: string, x: number, y: number, extra: Record<string, unknown> = {}) => ({
  id,
  type: 'text',
  text: id,
  x,
  y,
  width: 200,
  height: 100,
  ...extra
})

function boxes(preview: BoardPreview) {
  if (preview.kind !== 'board') throw new Error(`keine Zeichnung: ${preview.kind}`)
  return preview
}

describe('boardPreview', () => {
  it('Fehler der Datei werden ein Fehler der Kachel', () => {
    expect(boardPreview({ kind: 'unavailable', reason: 'missing' })).toEqual({ kind: 'problem', problem: 'missing' })
    expect(boardPreview({ kind: 'unavailable', reason: 'unreadable' })).toEqual({
      kind: 'problem',
      problem: 'unreadable'
    })
    expect(boardPreview({ kind: 'unavailable', reason: 'outside' })).toEqual({ kind: 'problem', problem: 'outside' })
    expect(boardPreview({ kind: 'tooLarge' })).toEqual({ kind: 'problem', problem: 'tooLarge' })
    expect(boardPreview({ kind: 'text', text: '{kaputt', hash: 'h' })).toEqual({ kind: 'problem', problem: 'invalid' })
    expect(boardPreview({ kind: 'text', text: '[1, 2]', hash: 'h' })).toEqual({ kind: 'problem', problem: 'invalid' })
  })

  it('ein Board ohne Knoten ist leer, auch eine leere Datei', () => {
    expect(boardPreview(text({ nodes: [], edges: [] }))).toEqual({ kind: 'blank' })
    expect(boardPreview({ kind: 'text', text: '', hash: 'h' })).toEqual({ kind: 'blank' })
  })

  it('passt die Knoten mittig in die Fläche ein', () => {
    const preview = boxes(boardPreview(text({ nodes: [node('a', 0, 0), node('b', 2000, 800)], edges: [] })))
    const left = Math.min(...preview.boxes.map((box) => box.x))
    const right = Math.max(...preview.boxes.map((box) => box.x + box.width))
    const top = Math.min(...preview.boxes.map((box) => box.y))
    const bottom = Math.max(...preview.boxes.map((box) => box.y + box.height))
    expect(left).toBeGreaterThanOrEqual(0)
    expect(top).toBeGreaterThanOrEqual(0)
    expect(right).toBeLessThanOrEqual(PREVIEW_WIDTH)
    expect(bottom).toBeLessThanOrEqual(PREVIEW_HEIGHT)
    expect(left + right).toBeCloseTo(PREVIEW_WIDTH)
    expect(top + bottom).toBeCloseTo(PREVIEW_HEIGHT)
  })

  it('zeichnet ein kleines Board höchstens halb so groß', () => {
    const preview = boxes(boardPreview(text({ nodes: [node('a', 10, 10)], edges: [] })))
    expect(preview.boxes[0]).toMatchObject({ width: 100, height: 50 })
  })

  it('Gruppen liegen hinten; Kanten verbinden die Mitten', () => {
    const doc = {
      nodes: [
        node('a', 0, 0),
        { ...node('g', -50, -50), type: 'group', label: 'Rahmen', width: 600, height: 300 },
        node('b', 300, 0)
      ],
      edges: [
        { id: 'e', fromNode: 'a', toNode: 'b' },
        { id: 'x', fromNode: 'a', toNode: 'fehlt' }
      ]
    }
    const preview = boxes(boardPreview(text(doc)))
    expect(preview.boxes.map((box) => box.kind)).toEqual(['group', 'text', 'text'])
    expect(preview.lines).toHaveLength(1)
    const [a, b] = [preview.boxes[1]!, preview.boxes[2]!]
    expect(preview.lines[0]).toMatchObject({ x1: a.x + a.width / 2, y1: a.y + a.height / 2, x2: b.x + b.width / 2 })
  })

  it('Text ohne Markdown-Zeichen, Dateien mit Namen, Links ohne Schema', () => {
    const doc = {
      nodes: [
        node('a', 0, 0, { text: '\n# **Ziel**\nmehr', width: 1600, height: 400 }),
        node('f', 0, 500, { type: 'file', file: 'docs/plan.md', width: 1600, height: 400 }),
        node('l', 0, 1000, { type: 'link', url: 'https://example.org/x', width: 1600, height: 400 })
      ],
      edges: []
    }
    const preview = boxes(boardPreview(text(doc)))
    expect(preview.boxes.map((box) => box.label)).toEqual(['Ziel', 'plan.md', 'example.org/x'])
  })

  it('lässt Knoten ohne endliche Lage weg', () => {
    // JSON liest 1e999 als Unendlich.
    const raw = JSON.stringify({ nodes: [node('a', 0, 0), node('b', 0, 0, { width: 7 })], edges: [] })
    const state = { kind: 'text', text: raw.replace('"width":7', '"width":1e999'), hash: 'h' } as const
    expect(boxes(boardPreview(state)).boxes).toHaveLength(1)
  })

  const stroke = (id: string, points: number[], more: object = {}) => ({ id, tool: 'pen', points, width: 4, ...more })
  const withStrokes = (nodes: object[], strokes: object[]) =>
    boxes(boardPreview(text({ nodes, edges: [], metadata: { minimap: { version: 1, strokes } } })))

  it('ein Board nur mit Strichen ist nicht leer; sie passen in die Fläche, auch mit ihrer Dicke', () => {
    const { ink, boxes: drawn } = withStrokes([], [stroke('s', [-1000, 0, 3000, 2000], { width: 30 })])
    expect(drawn).toEqual([])
    const [x, y] = [-1000 - 15, 0 - 15].map((edge, axis) => edge * ink!.scale + [ink!.x, ink!.y][axis]!)
    expect(y).toBeCloseTo(14)
    expect(x! + (4000 + 30) * ink!.scale).toBeCloseTo(PREVIEW_WIDTH - x!)
    expect(ink!.strokes.map(({ id }) => id)).toEqual(['s'])
  })

  it('Knoten und Striche teilen sich dieselbe Lage; dünne Striche bleiben sichtbar', () => {
    const { ink, boxes: drawn } = withStrokes([node('a', 0, 0)], [stroke('s', [4000, 0, 4000, 2000])])
    expect(drawn[0]!.x).toBeCloseTo(ink!.x)
    expect(drawn[0]!.width).toBeCloseTo(200 * ink!.scale)
    expect(ink!.strokes[0]!.width * ink!.scale).toBeCloseTo(1)
  })

  it('zeichnet höchstens 400 Striche und 20.000 Zahlen; Anfang und Ende eines Strichs bleiben', () => {
    const many = Array.from({ length: 500 }, (_, at) => stroke(`s${at}`, [at, 0]))
    expect(withStrokes([], many).ink!.strokes).toHaveLength(400)
    const long = Array.from({ length: 100_000 }, (_, at) => at)
    const { points } = withStrokes([], [stroke('lang', long)]).ink!.strokes[0]!
    expect(points.length).toBeLessThanOrEqual(20_002)
    expect([...points.slice(0, 2), ...points.slice(-2)]).toEqual([0, 1, 99_998, 99_999])
  })

  it('ohne Striche steht keine Zeichnung da', () => {
    expect(boxes(boardPreview(text({ nodes: [node('a', 0, 0)], edges: [] })))).not.toHaveProperty('ink')
  })

  it('Farben nur als Preset oder Hex; Fremdes bleibt farblos', () => {
    const doc = { nodes: [node('a', 0, 0, { color: '1' }), node('b', 300, 0, { color: 'url(x)' })], edges: [] }
    const preview = boxes(boardPreview(text(doc)))
    expect(preview.boxes[0]!.color).toMatch(/^#[0-9a-f]{6}$/)
    expect(preview.boxes[1]!.color).toBeUndefined()
  })
})

describe('fitLabel', () => {
  it('kürzt auf die Breite und lässt zu kleine Rechtecke leer', () => {
    expect(fitLabel('Ein langer Titel', 60, 30)).toBe('Ein lan…')
    expect(fitLabel('Kurz', 200, 30)).toBe('Kurz')
    expect(fitLabel('Kurz', 200, 10)).toBe('')
    expect(fitLabel('Kurz', 20, 30)).toBe('')
  })
})
