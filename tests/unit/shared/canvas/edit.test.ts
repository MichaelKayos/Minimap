import { describe, expect, it } from 'vitest'
import type { CanvasDoc, CanvasEdge, CanvasNode } from '../../../../src/shared/canvas/model'
import {
  addEdge,
  addNode,
  ensureAdvanced,
  flipEdge,
  moveNodes,
  newId,
  removeItems,
  resizeNode,
  setEdgeFields,
  setEdgeStyle,
  setNodeFields,
  setNodeStyle
} from '../../../../src/shared/canvas/edit'

function node(id: string, extra: Record<string, unknown> = {}): CanvasNode {
  return { id, type: 'text', x: 0, y: 0, width: 100, height: 50, text: id, ...extra }
}

function doc(nodes: CanvasNode[], edges: CanvasEdge[] = [], rest: Record<string, unknown> = {}): CanvasDoc {
  return { nodes, edges, ...rest }
}

describe('newId', () => {
  it('liefert 16 Hex-Zeichen und meidet vorhandene ids', () => {
    const id = newId(new Set())
    expect(id).toMatch(/^[0-9a-f]{16}$/)
    expect(newId(new Set([id]))).not.toBe(id)
  })
})

describe('addNode', () => {
  it('vergibt eine neue id ohne Bindestrich', () => {
    const { doc: next, id } = addNode(doc([node('a')]), { type: 'text', text: 'hi', x: 1, y: 2, width: 3, height: 4 })
    expect(id).toMatch(/^[0-9a-f]{16}$/)
    expect(id).not.toContain('-')
    expect(next.nodes).toHaveLength(2)
    expect(next.nodes[1]!.id).toBe(id)
  })

  it('schreibt die Felder in der Reihenfolge von Obsidian', () => {
    const { doc: next } = addNode(doc([]), { color: '1', height: 4, width: 3, y: 2, x: 1, text: 'hi', type: 'text' })
    expect(Object.keys(next.nodes[0]!)).toEqual(['id', 'type', 'text', 'x', 'y', 'width', 'height', 'color'])
  })

  it('stellt bei Dateiknoten subpath hinter file', () => {
    const { doc: next } = addNode(doc([]), {
      subpath: '#h',
      x: 0,
      y: 0,
      width: 1,
      height: 1,
      file: 'a.md',
      type: 'file'
    })
    expect(Object.keys(next.nodes[0]!)).toEqual(['id', 'type', 'file', 'subpath', 'x', 'y', 'width', 'height'])
  })

  it('ändert die Eingabe nicht', () => {
    const d = doc([node('a')])
    addNode(d, { type: 'group', label: 'g', x: 0, y: 0, width: 1, height: 1 })
    expect(d.nodes).toHaveLength(1)
  })

  it('ergänzt metadata nur bei Advanced-Feldern', () => {
    const plain = addNode(doc([]), { type: 'text', text: '', x: 0, y: 0, width: 1, height: 1 }).doc
    expect(plain.metadata).toBeUndefined()
    const adv = addNode(doc([]), { type: 'text', text: '', x: 0, y: 0, width: 1, height: 1, zIndex: 2 }).doc
    expect(adv.metadata).toEqual({ version: '1.0-1.0' })
  })
})

describe('moveNodes', () => {
  it('rundet auf ganze Zahlen', () => {
    const next = moveNodes(doc([node('a', { x: 1, y: 1 }), node('b')]), ['a'], 0.6, -2.4)
    expect(next.nodes[0]!.x).toBe(2)
    expect(next.nodes[0]!.y).toBe(-1)
  })

  it('teilt unveränderte Knoten und lässt die Eingabe stehen', () => {
    const d = doc([node('a'), node('b')])
    const next = moveNodes(d, ['a'], 5, 5)
    expect(next.nodes[1]!).toBe(d.nodes[1]!)
    expect(d.nodes[0]!.x).toBe(0)
  })
})

describe('resizeNode', () => {
  it('setzt Rechteck gerundet', () => {
    const next = resizeNode(doc([node('a')]), 'a', { x: 1.4, y: 2.6, width: 50.5, height: 20.2 })
    expect(next.nodes[0]!).toMatchObject({ x: 1, y: 3, width: 51, height: 20 })
  })

  it('hält ratio und leitet die Höhe aus der Breite ab', () => {
    const next = resizeNode(doc([node('a', { ratio: 2 })]), 'a', { x: 0, y: 0, width: 200, height: 999 })
    expect(next.nodes[0]!.width).toBe(200)
    expect(next.nodes[0]!.height).toBe(100)
  })
})

describe('removeItems', () => {
  it('entfernt anhängende Kanten', () => {
    const d = doc(
      [node('a'), node('b'), node('c')],
      [
        { id: 'e1', fromNode: 'a', toNode: 'b' },
        { id: 'e2', fromNode: 'b', toNode: 'c' },
        { id: 'e3', fromNode: 'a', toNode: 'c' }
      ]
    )
    const next = removeItems(d, ['a'], ['e2'])
    expect(next.nodes.map((n) => n.id)).toEqual(['b', 'c'])
    expect(next.edges).toEqual([])
  })
})

describe('setNodeFields', () => {
  it('lässt metadata einer reinen Datei weg, wenn nur color gesetzt wird', () => {
    const next = setNodeFields(doc([node('a')]), ['a'], { color: '3' })
    expect(next.nodes[0]!.color).toBe('3')
    expect(next.metadata).toBeUndefined()
  })

  it('löscht ein Feld bei undefined, ohne den Schlüssel zu behalten', () => {
    const next = setNodeFields(doc([node('a', { color: '3' })]), ['a'], { color: undefined })
    expect('color' in next.nodes[0]!).toBe(false)
  })

  it('behält die Position eines vorhandenen Feldes und hängt neue an', () => {
    const next = setNodeFields(doc([node('a')]), ['a'], { text: 'x', color: '1' })
    expect(Object.keys(next.nodes[0]!).slice(-2)).toEqual(['text', 'color'])
    expect(Object.keys(next.nodes[0]!).indexOf('text')).toBe(Object.keys(node('a')).indexOf('text'))
  })

  it('ergänzt metadata bei zIndex', () => {
    const next = setNodeFields(doc([node('a')]), ['a'], { zIndex: 1 })
    expect(next.metadata).toEqual({ version: '1.0-1.0' })
  })

  it('fügt beim Entfernen eines Advanced-Feldes kein metadata hinzu', () => {
    const next = setNodeFields(doc([node('a', { zIndex: 1 })]), ['a'], { zIndex: undefined })
    expect(next.metadata).toBeUndefined()
  })
})

describe('setNodeStyle', () => {
  it('setzt den Wert und ergänzt metadata.version in reiner Datei', () => {
    const next = setNodeStyle(doc([node('a')]), ['a'], 'shape', 'pill')
    expect(next.nodes[0]!.styleAttributes).toEqual({ shape: 'pill' })
    expect(next.metadata).toEqual({ version: '1.0-1.0' })
  })

  it('mit Standardwert entfernt den Schlüssel und leeres styleAttributes', () => {
    const d = doc([node('a', { styleAttributes: { shape: 'pill' } })], [], { metadata: { version: '1.0-1.0' } })
    const next = setNodeStyle(d, ['a'], 'shape', 'rectangle')
    expect('styleAttributes' in next.nodes[0]!).toBe(false)
  })

  it('mit undefined entfernt den Schlüssel und lässt fremde stehen', () => {
    const d = doc([node('a', { styleAttributes: { shape: 'pill', other: 1 } })])
    const next = setNodeStyle(d, ['a'], 'shape', undefined)
    expect(next.nodes[0]!.styleAttributes).toEqual({ other: 1 })
    expect(next.metadata).toBeUndefined()
  })

  it('ändert die Eingabe nicht', () => {
    const d = doc([node('a', { styleAttributes: { shape: 'pill' } })])
    setNodeStyle(d, ['a'], 'shape', 'diamond')
    expect(d.nodes[0]!.styleAttributes).toEqual({ shape: 'pill' })
  })
})

describe('Kanten', () => {
  it('addEdge ordnet die Felder wie Obsidian', () => {
    const { doc: next, id } = addEdge(doc([node('a'), node('b')]), {
      label: 'l',
      color: '2',
      toEnd: 'arrow',
      toSide: 'left',
      toNode: 'b',
      fromSide: 'right',
      fromNode: 'a'
    })
    expect(id).toMatch(/^[0-9a-f]{16}$/)
    expect(Object.keys(next.edges[0]!)).toEqual([
      'id',
      'fromNode',
      'fromSide',
      'toNode',
      'toSide',
      'toEnd',
      'color',
      'label'
    ])
    expect(next.metadata).toBeUndefined()
  })

  it('addEdge mit Floating ergänzt metadata', () => {
    const { doc: next } = addEdge(doc([]), { fromNode: 'a', toNode: 'b', fromFloating: true })
    expect(next.metadata).toEqual({ version: '1.0-1.0' })
  })

  it('setEdgeFields löscht bei undefined', () => {
    const d = doc([], [{ id: 'e', fromNode: 'a', toNode: 'b', label: 'x' }])
    const next = setEdgeFields(d, ['e'], { label: undefined, color: '1' })
    expect(next.edges[0]!).toEqual({ id: 'e', fromNode: 'a', toNode: 'b', color: '1' })
    expect(next.metadata).toBeUndefined()
  })

  it('setEdgeStyle kennt Standardwerte', () => {
    const d = doc([], [{ id: 'e', fromNode: 'a', toNode: 'b' }])
    const set = setEdgeStyle(d, ['e'], 'pathfindingMethod', 'square')
    expect(set.edges[0]!.styleAttributes).toEqual({ pathfindingMethod: 'square' })
    expect(set.metadata).toEqual({ version: '1.0-1.0' })
    const back = setEdgeStyle(set, ['e'], 'pathfindingMethod', 'bezier')
    expect('styleAttributes' in back.edges[0]!).toBe(false)
  })

  it('flipEdge tauscht Knoten, Seiten und Floating, Enden bleiben', () => {
    const d = doc(
      [],
      [
        {
          id: 'e',
          fromNode: 'a',
          fromSide: 'right',
          toNode: 'b',
          toSide: 'left',
          fromEnd: 'none',
          toEnd: 'arrow',
          fromFloating: true,
          toFloating: false
        }
      ]
    )
    const next = flipEdge(d, 'e')
    expect(next.edges[0]!).toEqual({
      id: 'e',
      fromNode: 'b',
      fromSide: 'left',
      toNode: 'a',
      toSide: 'right',
      fromEnd: 'none',
      toEnd: 'arrow',
      fromFloating: false,
      toFloating: true
    })
    expect(Object.keys(next.edges[0]!)).toEqual(Object.keys(d.edges[0]!))
  })

  it('flipEdge ohne gespeicherte Enden lässt sie fehlen und dreht die Richtung', () => {
    const d = doc([], [{ id: 'e', fromNode: 'a', toNode: 'b' }])
    const next = flipEdge(d, 'e')
    expect(next.edges[0]).toEqual({ id: 'e', fromNode: 'b', toNode: 'a' })
    expect(next.metadata).toBeUndefined()
  })

  it('flipEdge mit ausdrücklichen Enden: Pfeil zeigt zum bisherigen Anfangsknoten', () => {
    const d = doc([], [{ id: 'e', fromNode: 'a', toNode: 'b', fromEnd: 'none', toEnd: 'arrow' }])
    const next = flipEdge(d, 'e')
    expect(next.edges[0]).toMatchObject({ toNode: 'a', fromNode: 'b', fromEnd: 'none', toEnd: 'arrow' })
  })
})

describe('ensureAdvanced', () => {
  it('hängt metadata ans Ende der Wurzel', () => {
    const next = ensureAdvanced(doc([], [], { extra: 1 }))
    expect(Object.keys(next)).toEqual(['nodes', 'edges', 'extra', 'metadata'])
    expect(next.metadata).toEqual({ version: '1.0-1.0' })
  })

  it('stellt version an den Anfang eines vorhandenen metadata', () => {
    const next = ensureAdvanced(doc([], [], { metadata: { foo: 1 } }))
    expect(Object.keys(next.metadata ?? {})).toEqual(['version', 'foo'])
  })

  it('lässt eine vorhandene version stehen und gibt dasselbe Objekt zurück', () => {
    const d = doc([], [], { metadata: { version: '1.0-1.0' } })
    expect(ensureAdvanced(d)).toBe(d)
  })
})
