import { describe, expect, it } from 'vitest'
import type { CanvasDoc, CanvasEdge, CanvasNode } from '@src/shared/canvas/model'
import {
  centeredBox,
  conflictLabel,
  deleteSelection,
  dragDelta,
  dragSet,
  fileValueFor,
  keyAction,
  moveSelection,
  parseLinkUrl,
  reconnectEdge,
  sideAt,
  measuredBox,
  nodeText,
  flowNodeIdOf,
  TEXT_NODE_SIZE,
  vaultFrom,
  type KeyContext,
  type KeyInput
} from '@src/renderer/src/canvas/interaction'

function node(id: string, extra: Partial<CanvasNode> = {}): CanvasNode {
  return { id, type: 'text', x: 0, y: 0, width: 100, height: 50, text: id, ...extra }
}

/** Ein Knoten ohne `text`, wie ihn Datei, Link und Gruppe haben. */
function bare(id: string, extra: Partial<CanvasNode>): CanvasNode {
  return { id, type: 'text', x: 0, y: 0, width: 100, height: 50, ...extra }
}

function edge(id: string, fromNode: string, toNode: string): CanvasEdge {
  return { id, fromNode, toNode }
}

const key = (k: string, extra: Partial<KeyInput> = {}): KeyInput => ({
  key: k,
  ctrlKey: false,
  metaKey: false,
  shiftKey: false,
  altKey: false,
  ...extra
})

const ready: KeyContext = { active: true, typing: false, editable: true, hasSelection: true }

describe('Tasten', () => {
  it('Pfeiltaste verschiebt um 10, mit Umschalt um 1', () => {
    expect(keyAction(key('ArrowLeft'), ready)).toEqual({ kind: 'move', dx: -10, dy: 0 })
    expect(keyAction(key('ArrowRight'), ready)).toEqual({ kind: 'move', dx: 10, dy: 0 })
    expect(keyAction(key('ArrowUp'), ready)).toEqual({ kind: 'move', dx: 0, dy: -10 })
    expect(keyAction(key('ArrowDown', { shiftKey: true }), ready)).toEqual({ kind: 'move', dx: 0, dy: 1 })
  })

  it('Entf und Rücktaste löschen die Auswahl', () => {
    expect(keyAction(key('Delete'), ready)).toEqual({ kind: 'delete' })
    expect(keyAction(key('Backspace'), ready)).toEqual({ kind: 'delete' })
    expect(keyAction(key('Delete'), { ...ready, hasSelection: false })).toBeUndefined()
  })

  it('Strg/⌘+Z macht rückgängig, mit Umschalt wiederholt es', () => {
    expect(keyAction(key('z', { ctrlKey: true }), ready)).toEqual({ kind: 'undo' })
    expect(keyAction(key('z', { metaKey: true }), ready)).toEqual({ kind: 'undo' })
    expect(keyAction(key('Z', { ctrlKey: true, shiftKey: true }), ready)).toEqual({ kind: 'redo' })
    expect(keyAction(key('z'), ready)).toBeUndefined()
  })

  it('Strg/⌘+A wählt alles, auch ohne Auswahl', () => {
    expect(keyAction(key('a', { ctrlKey: true }), { ...ready, hasSelection: false })).toEqual({ kind: 'selectAll' })
  })

  it('Esc hebt eine Auswahl auf, ohne Auswahl bleibt es der Vorschau', () => {
    expect(keyAction(key('Escape'), ready)).toEqual({ kind: 'clearSelection' })
    expect(keyAction(key('Escape'), { ...ready, hasSelection: false })).toBeUndefined()
  })

  it('reagiert nur in der aktiven Hälfte und nicht beim Tippen', () => {
    expect(keyAction(key('Delete'), { ...ready, active: false })).toBeUndefined()
    expect(keyAction(key('Delete'), { ...ready, typing: true })).toBeUndefined()
    expect(keyAction(key('z', { ctrlKey: true }), { ...ready, typing: true })).toBeUndefined()
  })

  it('ändert nichts, wenn die Canvas nicht bearbeitbar ist, wählt aber noch aus', () => {
    const locked = { ...ready, editable: false }
    expect(keyAction(key('Delete'), locked)).toBeUndefined()
    expect(keyAction(key('ArrowLeft'), locked)).toBeUndefined()
    expect(keyAction(key('z', { ctrlKey: true }), locked)).toBeUndefined()
    expect(keyAction(key('a', { ctrlKey: true }), locked)).toEqual({ kind: 'selectAll' })
    expect(keyAction(key('Escape'), locked)).toEqual({ kind: 'clearSelection' })
  })

  describe('mit Fokus auf der Fläche', () => {
    const surface: KeyContext = { ...ready, hasSelection: false, onSurface: true }

    it('ohne Auswahl verschieben Pfeile den Ausschnitt, mit Umschalt feiner; mit Auswahl die Auswahl', () => {
      expect(keyAction(key('ArrowRight'), surface)).toEqual({ kind: 'pan', dx: -80, dy: 0 })
      expect(keyAction(key('ArrowUp', { shiftKey: true }), surface)).toEqual({ kind: 'pan', dx: 0, dy: 10 })
      expect(keyAction(key('ArrowRight'), { ...surface, hasSelection: true })).toEqual({ kind: 'move', dx: 10, dy: 0 })
    })

    it('Plus und Minus zoomen, 0 passt ein, auch mit Auswahl und nur zum Ansehen', () => {
      for (const context of [surface, { ...surface, hasSelection: true }, { ...surface, editable: false }]) {
        expect(keyAction(key('+'), context)).toEqual({ kind: 'zoomIn' })
        expect(keyAction(key('+', { shiftKey: true }), context)).toEqual({ kind: 'zoomIn' })
        // Auf der US-Tastatur liegt „+“ auf der Umschaltebene von „=“.
        expect(keyAction(key('='), context)).toEqual({ kind: 'zoomIn' })
        expect(keyAction(key('-'), context)).toEqual({ kind: 'zoomOut' })
        expect(keyAction(key('0'), context)).toEqual({ kind: 'fit' })
      }
    })

    it('Strg, ⌘ und Alt bleiben der App, etwa ihrem Zoom, und Tab dem Fokus', () => {
      for (const k of ['+', '-', '0', 'ArrowLeft'])
        for (const modifier of ['ctrlKey', 'metaKey', 'altKey'])
          expect(keyAction(key(k, { [modifier]: true }), surface)).toBeUndefined()
      expect(keyAction(key('Tab'), surface)).toBeUndefined()
    })

    it('ohne Fokus auf der Fläche oder beim Tippen gelten sie nicht', () => {
      for (const k of ['+', '-', '0', 'ArrowLeft']) {
        expect(keyAction(key(k), { ...surface, onSurface: false })).toBeUndefined()
        expect(keyAction(key(k), { ...surface, typing: true })).toBeUndefined()
      }
    })
  })

  it('Enter und Leertaste wählen nur ein Element mit Fokus', () => {
    for (const k of ['Enter', ' ']) {
      expect(keyAction(key(k), { ...ready, hasSelection: false, onItem: true })).toEqual({ kind: 'toggle' })
      expect(keyAction(key(k), { ...ready, editable: false, onItem: true })).toEqual({ kind: 'toggle' })
      expect(keyAction(key(k), ready)).toBeUndefined()
      expect(keyAction(key(k, { altKey: true }), { ...ready, onItem: true })).toBeUndefined()
    }
  })

  it('lässt Pfeiltasten mit Strg, ⌘ oder Alt in Ruhe', () => {
    expect(keyAction(key('ArrowLeft', { ctrlKey: true }), ready)).toBeUndefined()
    expect(keyAction(key('ArrowLeft', { altKey: true }), ready)).toBeUndefined()
  })
})

describe('Ziehen', () => {
  it('die Verschiebung ist Ende minus Anfang', () => {
    expect(dragDelta({ x: 10, y: 20 }, { x: 35, y: 15 })).toEqual({ dx: 25, dy: -5 })
  })

  it('Gruppe ziehen bewegt ihren Inhalt mit', () => {
    const d: CanvasDoc = {
      nodes: [
        node('g', { type: 'group', x: 0, y: 0, width: 400, height: 300 }),
        node('in', { x: 10, y: 10 }),
        node('out', { x: 500, y: 0 })
      ],
      edges: []
    }
    expect(dragSet(d, ['g'])).toEqual(['g', 'in'])
    expect(dragSet(d, ['out'])).toEqual(['out'])
  })

  it('ein Knoten, der selbst gewählt ist und in der Gruppe liegt, kommt nur einmal vor', () => {
    const d: CanvasDoc = {
      nodes: [node('g', { type: 'group', width: 400, height: 300 }), node('in', { x: 10, y: 10 })],
      edges: []
    }
    expect(dragSet(d, ['in', 'g'])).toEqual(['in', 'g'])
  })

  it('Pfeiltasten bewegen eine Gruppe samt Inhalt', () => {
    const d: CanvasDoc = {
      nodes: [node('g', { type: 'group', width: 400, height: 300 }), node('in', { x: 10, y: 10 })],
      edges: []
    }
    const moved = moveSelection(d, { nodes: ['g'], edges: [] }, 10, 0)
    expect(moved.nodes.map((n) => n.x)).toEqual([10, 20])
  })
})

describe('Löschen', () => {
  it('Entf löscht Auswahl samt Kanten', () => {
    const d: CanvasDoc = {
      nodes: [node('a'), node('b'), node('c')],
      edges: [edge('ab', 'a', 'b'), edge('bc', 'b', 'c'), edge('ac', 'a', 'c')]
    }
    const next = deleteSelection(d, { nodes: ['a'], edges: ['bc'] })
    expect(next.nodes.map((n) => n.id)).toEqual(['b', 'c'])
    expect(next.edges).toEqual([])
  })
})

describe('Link-Adresse', () => {
  it('nimmt nur http und https', () => {
    expect(parseLinkUrl('https://example.com/a?b=1')).toBe('https://example.com/a?b=1')
    expect(parseLinkUrl('  http://example.com  ')).toBe('http://example.com')
    expect(parseLinkUrl('javascript:alert(1)')).toBeUndefined()
    expect(parseLinkUrl('file:///etc/passwd')).toBeUndefined()
    expect(parseLinkUrl('example.com')).toBeUndefined()
    expect(parseLinkUrl('')).toBeUndefined()
  })
})

describe('neue Knoten', () => {
  it('Textknoten hat 250×60 an der Mausposition', () => {
    expect(TEXT_NODE_SIZE).toEqual({ width: 250, height: 60 })
  })

  it('andere Knoten sitzen mit der Mitte auf dem Punkt', () => {
    const box = centeredBox({ width: 400, height: 300 }, { x: 100, y: 100 })
    expect(box).toEqual({ x: -100, y: -50, width: 400, height: 300 })
  })
})

describe('Pfad von Dateiknoten', () => {
  it('erkennt den Vault am aufgelösten Pfad eines vorhandenen Knotens', () => {
    expect(vaultFrom('notizen/a.md', 'vault/notizen/a.md')).toBe('vault')
    expect(vaultFrom('/a.md', 'a.md')).toBe('')
    expect(vaultFrom('a.md', 'anderswo/b.md')).toBeUndefined()
  })

  it('gilt ab dem Vault', () => {
    expect(fileValueFor('vault/notizen/a.md', 'vault')).toBe('notizen/a.md')
    expect(fileValueFor('notizen/a.md', '')).toBe('notizen/a.md')
    expect(fileValueFor('notizen/a.md', undefined)).toBe('notizen/a.md')
  })

  it('geht für eine Datei außerhalb des Vaults nach oben', () => {
    expect(fileValueFor('anderes/b.md', 'vault/tief')).toBe('../../anderes/b.md')
  })
})

describe('Hinweis auf Überschriebenes', () => {
  const d: CanvasDoc = {
    nodes: [
      node('t', { text: 'Erste Zeile\nzweite' }),
      bare('f', { type: 'file', file: 'ordner/Notiz.md' }),
      bare('l', { type: 'link', url: 'https://example.com/x' }),
      bare('g', { type: 'group', label: 'Plan' })
    ],
    edges: [edge('e', 't', 'f')]
  }

  it('nennt den Knoten nach seinem Inhalt', () => {
    expect(conflictLabel(d, { kind: 'node', id: 't', fields: ['text'] })).toBe('Erste Zeile')
    expect(conflictLabel(d, { kind: 'node', id: 'f', fields: ['x'] })).toBe('Notiz.md')
    expect(conflictLabel(d, { kind: 'node', id: 'l', fields: ['x'] })).toBe('example.com')
    expect(conflictLabel(d, { kind: 'node', id: 'g', fields: ['x'] })).toBe('Plan')
  })

  it('fällt auf die id zurück, bei Kanten auch', () => {
    expect(conflictLabel(d, { kind: 'node', id: 'weg', fields: [] })).toBe('weg')
    expect(conflictLabel(d, { kind: 'edge', id: 'e', fields: [] })).toBe('e')
  })

  it('kürzt, überspringt Leerzeilen und fällt bei leerem Inhalt auf Namen oder id zurück', () => {
    const more: CanvasDoc = {
      nodes: [
        node('lang', { text: `${'x'.repeat(41)}\nzwei` }),
        node('genau', { text: 'y'.repeat(40) }),
        node('leer', { text: '  \n\n  Dritte  \n' }),
        node('nichts', { text: ' \n ', label: 'Name' }),
        node('ohne', { text: '' }),
        bare('mail', { type: 'link', url: 'mailto:a@b.de' }),
        bare('kaputt', { type: 'link', url: 'kein url' }),
        bare('ohneUrl', { type: 'link', label: 'Verweis' }),
        bare('ohneDatei', { type: 'file' }),
        bare('wurzel', { type: 'file', file: 'Notiz.md' }),
        bare('text', { type: 'file', file: 'a.md', text: 'Zeile' })
      ],
      edges: [{ id: 'k', fromNode: 'lang', toNode: 'genau', label: 'Kante' }]
    }
    const label = (id: string, kind: 'node' | 'edge' = 'node') => conflictLabel(more, { kind, id, fields: [] })
    expect(label('lang')).toBe(`${'x'.repeat(40)}…`)
    expect(label('genau')).toBe('y'.repeat(40))
    expect(label('leer')).toBe('Dritte')
    expect(label('nichts')).toBe('Name')
    expect(label('ohne')).toBe('ohne')
    expect(label('mail')).toBe('mailto:a@b.de')
    expect(label('kaputt')).toBe('kein url')
    expect(label('ohneUrl')).toBe('Verweis')
    expect(label('ohneDatei')).toBe('ohneDatei')
    expect(label('wurzel')).toBe('Notiz.md')
    expect(label('text')).toBe('a.md')
    expect(label('k', 'edge')).toBe('Kante')
  })
})

describe('Kante auf einem Knoten loslassen', () => {
  const box = { x: 100, y: 100, width: 200, height: 80 }

  it('nimmt die Seite, deren Rand dem Zeiger am nächsten liegt', () => {
    expect(sideAt(box, { x: 200, y: 105 })).toBe('top')
    expect(sideAt(box, { x: 290, y: 140 })).toBe('right')
    expect(sideAt(box, { x: 200, y: 175 })).toBe('bottom')
    expect(sideAt(box, { x: 110, y: 140 })).toBe('left')
  })

  it('gilt auch knapp außerhalb des Knotens', () => {
    expect(sideAt(box, { x: 200, y: 183 })).toBe('bottom')
    expect(sideAt(box, { x: 95, y: 140 })).toBe('left')
  })

  it('entscheidet bei Gleichstand in der Reihenfolge oben, rechts, unten, links', () => {
    expect(sideAt(box, { x: 200, y: 140 })).toBe('top')
    expect(sideAt({ x: 0, y: 0, width: 100, height: 100 }, { x: 50, y: 50 })).toBe('top')
  })

  it('misst den Knoten im Fluss, ungemessen mit der Größe 0', () => {
    const internals = { positionAbsolute: { x: 10, y: 20 } }
    expect(measuredBox({ internals, measured: { width: 30, height: 40 } })).toEqual({
      x: 10,
      y: 20,
      width: 30,
      height: 40
    })
    expect(measuredBox({ internals, measured: {} })).toEqual({ x: 10, y: 20, width: 0, height: 0 })
  })

  it('findet den Knoten unter dem Zeiger nur auf der eigenen Fläche', () => {
    const surface = document.createElement('div')
    surface.innerHTML = '<div class="vue-flow__node" data-id="n1"><span>Text</span></div>'
    const inner = surface.querySelector('span')
    expect(flowNodeIdOf(inner, surface)).toBe('n1')
    expect(flowNodeIdOf(inner, document.createElement('div'))).toBeUndefined()
    expect(flowNodeIdOf(surface, surface)).toBeUndefined()
    expect(flowNodeIdOf(null, surface)).toBeUndefined()
  })
})

describe('Kante umhängen', () => {
  const a = node('a')
  const b = node('b')
  const c = node('c')
  const full = {
    id: 'e',
    fromNode: 'a',
    fromSide: 'right',
    toNode: 'b',
    toSide: 'left',
    color: '4',
    label: 'Weg',
    styleAttributes: { path: 'dotted' },
    plugin: { eigen: true }
  } as CanvasEdge
  const d: CanvasDoc = { nodes: [a, b, c], edges: [full, edge('f', 'b', 'c')] }

  it('hängt das Ende an einen anderen Knoten und behält id, Label, Farbe, Stil und Unbekanntes', () => {
    const out = reconnectEdge(d, 'e', 'to', 'c', 'top')
    expect(out.edges[0]).toEqual({ ...full, toNode: 'c', toSide: 'top' })
    expect(Object.keys(out.edges[0]!)).toEqual(Object.keys(full))
    expect(out.edges[1]).toBe(d.edges[1])
  })

  it('hängt auch den Anfang um', () => {
    const out = reconnectEdge(d, 'e', 'from', 'c', 'bottom')
    expect(out.edges[0]).toMatchObject({ fromNode: 'c', fromSide: 'bottom', toNode: 'b', toSide: 'left' })
  })

  it('wechselt nur die Seite am selben Knoten', () => {
    expect(reconnectEdge(d, 'e', 'to', 'b', 'top').edges[0]).toMatchObject({ toNode: 'b', toSide: 'top' })
  })

  it('legt keine Kante von einem Knoten auf sich selbst an', () => {
    expect(reconnectEdge(d, 'e', 'to', 'a', 'top')).toBe(d)
    expect(reconnectEdge(d, 'e', 'from', 'b', 'top')).toBe(d)
  })

  it('lässt das Dokument gleich, wenn sich nichts ändert, die Kante fehlt oder der Knoten fehlt', () => {
    expect(reconnectEdge(d, 'e', 'to', 'b', 'left')).toBe(d)
    expect(reconnectEdge(d, 'weg', 'to', 'c', 'top')).toBe(d)
    expect(reconnectEdge(d, 'e', 'to', 'weg', 'top')).toBe(d)
  })
})

describe('nodeText: der Text eines Textknotens zum Bearbeiten (infrastructure/24)', () => {
  it('liefert den Text, leer statt fehlend, und nichts für andere Knoten', () => {
    const doc = {
      nodes: [
        { id: 't', type: 'text', text: 'Hallo', x: 0, y: 0, width: 1, height: 1 },
        { id: 'leer', type: 'text', x: 0, y: 0, width: 1, height: 1 },
        { id: 'g', type: 'group', x: 0, y: 0, width: 1, height: 1 }
      ],
      edges: []
    } as unknown as CanvasDoc
    expect(nodeText(doc, 't')).toBe('Hallo')
    expect(nodeText(doc, 'leer')).toBe('')
    expect(nodeText(doc, 'g')).toBeUndefined()
    expect(nodeText(doc, 'fehlt')).toBeUndefined()
    expect(nodeText(undefined, 't')).toBeUndefined()
  })
})
