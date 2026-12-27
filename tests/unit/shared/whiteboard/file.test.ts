import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import { INKS, QUICK_STYLE, type Board } from '@src/shared/whiteboard/board'
import { readWhiteboard, whiteboardText } from '@src/shared/whiteboard/file'
import { BOARD_LIMITS, boardSchema } from '@src/shared/whiteboard/schema'
import type { WhiteboardPage } from '@src/shared/whiteboard/saved'
import type { Stroke } from '@src/shared/whiteboard/stroke'

const board: Board = {
  strokes: [
    { id: 's1', tool: 'pen', points: [1, 2, 30, 40], color: INKS.red, ...QUICK_STYLE },
    { id: 's2', tool: 'arrow', points: [0, 0, 50, 50], color: INKS.white, ...QUICK_STYLE }
  ],
  notes: [{ id: 'n1', x: 10, y: 20, text: 'Idee' }]
}
const page: WhiteboardPage = {
  title: 'Entwurf',
  view: { kind: 'saved', workspace: '7f0c5a3e-1a2b-4c3d-8e4f-5a6b7c8d9e0f' }
}

const textOf = (...args: Parameters<typeof whiteboardText>): string => {
  const written = whiteboardText(...args)
  if ('reason' in written) throw new Error(written.reason)
  return written.text
}
/** Das rohe JSON, wie ein anderes Programm es ändert. */
interface RawCanvas {
  eigen?: boolean
  nodes: Record<string, unknown>[]
  edges: unknown[]
  metadata: {
    frontmatter?: unknown
    minimap: {
      version: number
      groups?: string[]
      page: { view: unknown }
      strokes: (Record<string, unknown> | null)[]
    }
  }
}
const change = (text: string, edit: (data: RawCanvas) => void): string => {
  const data = JSON.parse(text) as RawCanvas
  edit(data)
  return JSON.stringify(data)
}

describe('Whiteboard als .canvas', () => {
  it('Notizen sind Textknoten, Striche und Seite stehen in der Erweiterung', () => {
    expect(JSON.parse(textOf(board, { page }))).toEqual({
      nodes: [
        {
          id: 'n1',
          type: 'text',
          x: 10,
          y: 20,
          width: 200,
          height: 120,
          color: '3',
          text: 'Idee',
          minimap: { kind: 'sticky' }
        }
      ],
      edges: [],
      metadata: {
        version: '1.0-1.0',
        minimap: { version: 1, page, strokes: board.strokes }
      }
    })
  })

  it('Speichern behält, was das Whiteboard nicht kennt', () => {
    const foreign = {
      card: { id: 'k', type: 'file', x: 0, y: 0, width: 9, height: 9, file: 'README.md' },
      kaputt: { id: 'b', tool: 'brush', points: 'keine' },
      edge: { id: 'e', fromNode: 'k', toNode: 'n1' }
    }
    const current = change(textOf(board, { page }), (data) => {
      data.eigen = true
      data.nodes[0]!['width'] = 400
      data.nodes.push(foreign.card)
      data.edges.push(foreign.edge)
      data.metadata.frontmatter = { a: 1 }
      data.metadata.minimap.groups = ['g']
      data.metadata.minimap.strokes[0]!['width'] = 9
      data.metadata.minimap.strokes.unshift(foreign.kaputt)
    })
    const next = { strokes: [board.strokes[0]!], notes: [{ ...board.notes[0]!, text: 'Neu' }] }
    const data = JSON.parse(textOf(next, { current }))
    expect(data).toMatchObject({
      eigen: true,
      nodes: [{ id: 'n1', width: 400, text: 'Neu' }, foreign.card],
      edges: [foreign.edge],
      metadata: { frontmatter: { a: 1 }, minimap: { groups: ['g'], page } }
    })
    expect(data.metadata.minimap.strokes).toEqual([foreign.kaputt, { ...board.strokes[0], width: 9 }])
    // Mit der Notiz geht nur ihre Kante.
    expect(JSON.parse(textOf({ strokes: [], notes: [] }, { current }))).toMatchObject({
      nodes: [foreign.card],
      edges: []
    })
  })

  it('schreibt nicht in eine Datei aus einer neueren Fassung', () => {
    const current = change(textOf(board), (data) => (data.metadata.minimap.version = 2))
    expect(whiteboardText(board, { current })).toEqual({ reason: 'newer-version' })
    expect(readWhiteboard(current)).toEqual({ reason: 'newer-version' })
  })

  it('kaputte Einträge fallen einzeln weg, eine ungültige Ansicht der Seite auch', () => {
    const text = change(textOf(board, { page }), (data) => {
      data.metadata.minimap.page.view = { kind: 'saved', workspace: '../x' }
      data.metadata.minimap.strokes.push(
        { ...board.strokes[0], id: 's3', points: ['1', 2] },
        { ...board.strokes[0], id: 's4', points: [1] },
        { ...board.strokes[0], points: [9, 9, 9, 9] },
        null
      )
    })
    expect(readWhiteboard(text)).toEqual({ board, page: { title: page.title } })
  })

  it('eine Seite mit einem absoluten Pfad verliert ihren Weg; ein alter Schlüssel fällt weg', () => {
    const kept = (path: string) => ({ kind: 'kept', view: { kind: 'page', page: { kind: 'worktree', path } } })
    const read = (view: unknown) =>
      readWhiteboard(
        change(textOf(board, { page }), (data) => {
          data.metadata.minimap.page = { key: 'C:/geheim', title: 'Seite', view } as { view: unknown }
        })
      )
    expect(read(kept('.claude/worktrees/a'))).toEqual({
      board,
      page: { title: 'Seite', view: kept('.claude/worktrees/a') }
    })
    for (const path of ['C:/projekte/a', '/home/a', '\\\\server\\a', '../a'])
      expect(read(kept(path)), path).toEqual({ board, page: { title: 'Seite' } })
    const contents = (worktree: string) => ({
      kind: 'contents',
      contents: [{ kind: 'worktreeFile', path: 'a.ts', worktree }]
    })
    expect(read(contents('wt/a'))).toHaveProperty('page.view', contents('wt/a'))
    expect(read(contents('/wt/a'))).not.toHaveProperty('page.view')
  })

  it('über den Grenzen ist es zu groß, statt etwas wegzulassen', () => {
    const note = (text: string) => ({ strokes: [], notes: [{ id: 'n', x: 0, y: 0, text }] })
    const line = Array.from({ length: BOARD_LIMITS.points / 2 }, () => 1)
    const long = (id: string): Stroke => ({ id, tool: 'pen', points: line, color: '#fff', ...QUICK_STYLE })
    const dots = Array.from({ length: BOARD_LIMITS.strokes + 1 }, (_, at): Stroke => ({
      ...board.strokes[0]!,
      id: `${at}`
    }))
    const fits = [note('a'.repeat(BOARD_LIMITS.text)), { strokes: [long('a'), long('b')], notes: [] }]
    const over = [
      note('a'.repeat(BOARD_LIMITS.text + 1)),
      { strokes: [long('a'), long('b'), board.strokes[0]!], notes: [] },
      { strokes: dots, notes: [] }
    ]
    for (const one of fits) expect(readWhiteboard(textOf(one))).toEqual({ board: one })
    for (const one of over) expect(readWhiteboard(textOf(one))).toEqual({ reason: 'too-large' })
  })

  it('was aus der Datei gelesen ist, nimmt auch der Vertrag an', () => {
    const strokes = [
      { id: 'a', tool: 'pen', points: [0, 0, 1, 1], color: 'red' },
      { id: 'b', tool: 'pen', points: [0, 0, 1], color: '#fff' },
      { id: 'c', tool: 'brush', points: [0, 0, 1, 1], width: 900, opacity: -1, tip: 'neu' },
      { id: 'd', tool: 'lasso', points: [0, 0] },
      { id: 'e', tool: 'pen', points: [0, 2e7] },
      { id: '', tool: 'pen', points: [0, 0] }
    ]
    const read = readWhiteboard(fileWith(strokes))
    if ('reason' in read) throw new Error(read.reason)
    const plain = { width: 2, opacity: 100, tip: 'round' }
    expect(read.board.strokes).toStrictEqual([
      { id: 'a', tool: 'pen', points: [0, 0, 1, 1], ...plain },
      { id: 'b', tool: 'pen', points: [0, 0], color: '#fff', ...plain },
      { id: 'c', tool: 'brush', points: [0, 0, 1, 1], width: 32, opacity: 10, tip: 'round' },
      { id: 'd', points: [0, 0], ...plain }
    ])
    expect(v.is(boardSchema, read.board)).toBe(true)
  })

  it('der Vertrag nimmt keine Farbe an, die etwas anderes als ein Hexwert ist', () => {
    const of = (color: string) => ({ strokes: [{ ...board.strokes[0], color }], notes: [] })
    expect(v.is(boardSchema, of('#ffff'))).toBe(true)
    for (const color of ['red', 'url(https://example.org)', '#fff;x', 'var(--x)'])
      expect(v.is(boardSchema, of(color)), color).toBe(false)
  })
})

/** Eine Datei mit diesen rohen Strichen. */
const fileWith = (strokes: unknown[]): string =>
  JSON.stringify({ nodes: [], edges: [], metadata: { minimap: { version: 1, strokes } } })

describe('Was ein Whiteboard ist (whiteboards, Regeln für Schritt 2)', () => {
  const empty = { board: { strokes: [], notes: [] } }

  it('jede lesbare Canvas, auch leer oder ohne die Erweiterung von Minimap', () => {
    for (const text of ['', ' \n', '{}', '{"nodes":[],"edges":[]}', '{"nodes":[],"edges":[],"metadata":{}}'])
      expect(readWhiteboard(text), text).toEqual(empty)
    const card = { id: 'k', type: 'text', x: 0, y: 0, width: 9, height: 9, text: 'Karte' }
    // Was das schnelle Zeichnen nicht zeigt, zählt es.
    expect(readWhiteboard(JSON.stringify({ nodes: [card] }))).toEqual({ ...empty, cards: 1 })
  })

  it('nicht: kein JSON, keine Canvas, eine unlesbare Erweiterung', () => {
    const texts = ['{', '[]', '{"nodes":{}}', '{"metadata":{"minimap":7}}', '{"metadata":{"minimap":{"strokes":{}}}}']
    for (const text of texts) expect(readWhiteboard(text), text).toEqual({ reason: 'not-a-whiteboard' })
  })

  it('ohne einen Strich entsteht keine leere Erweiterung', () => {
    expect(JSON.parse(textOf(empty.board))).toEqual({ nodes: [], edges: [], metadata: { version: '1.0-1.0' } })
    const plain = '{"nodes":[],"edges":[]}'
    expect(textOf(empty.board, { current: plain })).toBe(plain)
  })

  it('auch über eine unlesbare Erweiterung oder Canvas geschrieben, bleibt das Übrige stehen', () => {
    const current = '{"eigen":1,"nodes":7,"metadata":{"a":2,"minimap":{"strokes":{},"groups":["g"]}}}'
    expect(JSON.parse(textOf(board, { current }))).toMatchObject({
      eigen: 1,
      nodes: [{ id: 'n1' }],
      metadata: { a: 2, minimap: { version: 1, groups: ['g'], strokes: board.strokes } }
    })
  })
})

describe('Striche der anderen Art (whiteboards, Regeln für Schritt 2)', () => {
  const card = { id: 'k', type: 'file', x: 0.5, y: 0, width: 9, height: 9, file: 'README.md', eigen: [1] }
  const raw = {
    nodes: [
      card,
      { id: 'n', type: 'text', x: 1.25, y: 2, width: 9, height: 9, text: 'Notiz', minimap: { kind: 'sticky', a: 1 } }
    ],
    edges: [{ id: 'e', fromNode: 'k', toNode: 'n', eigen: true }],
    fremd: { a: 1 },
    metadata: {
      minimap: {
        version: 1,
        zukunft: 1,
        strokes: [
          ...['pen', 'arrow', 'brush', 'marker'].map((tool) => ({
            id: tool,
            tool,
            points: [0.1, 0.25, 7, 8],
            druck: [1]
          })),
          { id: 'fremd', tool: 'lasso', points: [1, 1, 2, 2, 3], color: 'url(#x)', width: 99, opacity: 0, tip: 'neu' },
          'roh'
        ]
      }
    }
  }
  const current = JSON.stringify(raw)
  const opened = (): Board => {
    const read = readWhiteboard(current)
    if ('reason' in read) throw new Error(read.reason)
    return read.board
  }

  it('unverändert gespeichert bleibt die Datei Zeichen für Zeichen gleich', () => {
    expect(opened().strokes.map(({ id }) => id)).toEqual(['pen', 'arrow', 'brush', 'marker', 'fremd'])
    expect(textOf(opened(), { current })).toBe(current)
  })

  it('ein neuer Strich kommt dazu, alles andere bleibt, wie es war', () => {
    const drawn = { ...board.strokes[0]!, id: 'neu' }
    const next = { ...opened(), strokes: [...opened().strokes, drawn] }
    const data = JSON.parse(textOf(next, { current })) as typeof raw
    expect(data).toEqual({
      ...raw,
      metadata: { minimap: { ...raw.metadata.minimap, strokes: [...raw.metadata.minimap.strokes, drawn] } }
    })
  })

  it('„Alles löschen“ nimmt jeden sichtbaren Strich, auch fremde; Karten und Unlesbares bleiben', () => {
    const data = JSON.parse(textOf({ strokes: [], notes: [] }, { current })) as typeof raw
    expect(data.nodes).toEqual([card])
    expect(data.metadata.minimap).toEqual({ version: 1, zukunft: 1, strokes: ['roh'] })
  })

  it('neu angelegt behält jeder Strich Werkzeug, Dicke, Deckkraft und Spitze', () => {
    const marker = {
      id: 'm',
      tool: 'marker',
      points: [1, 2, 3, 4],
      color: '#ffd15c',
      width: 22,
      opacity: 42,
      tip: 'flat'
    }
    const read = readWhiteboard(fileWith([marker]))
    if ('reason' in read) throw new Error(read.reason)
    expect(JSON.parse(textOf(read.board)).metadata.minimap.strokes).toEqual([marker])
  })
})
