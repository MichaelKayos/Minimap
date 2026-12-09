import { describe, expect, it } from 'vitest'
import type { CanvasDoc, CanvasEdge, CanvasNode } from '../../../../src/shared/canvas/model'
import { mergeCanvas } from '../../../../src/shared/canvas/merge'

function node(id: string, extra: Record<string, unknown> = {}): CanvasNode {
  return { id, type: 'text', x: 0, y: 0, width: 100, height: 50, text: id, ...extra }
}

function edge(id: string, fromNode: string, toNode: string): CanvasEdge {
  return { id, fromNode, toNode }
}

function doc(nodes: CanvasNode[], edges: CanvasEdge[] = [], rest: Record<string, unknown> = {}): CanvasDoc {
  return { nodes, edges, ...rest }
}

describe('mergeCanvas', () => {
  it('übernimmt einen nur von außen geänderten Knoten', () => {
    const base = doc([node('a')])
    const mine = doc([node('a'), node('b')])
    const theirs = doc([node('a', { text: 'neu' })])
    const { doc: merged, conflicts } = mergeCanvas(base, mine, theirs)
    expect(merged.nodes.find((n) => n.id === 'a')?.text).toBe('neu')
    expect(conflicts).toEqual([])
  })

  it('behält einen nur selbst geänderten Knoten', () => {
    const base = doc([node('a'), node('b')])
    const mine = doc([node('a', { x: 40 }), node('b')])
    const theirs = doc([node('a'), node('b', { text: 'neu' })])
    const { doc: merged, conflicts } = mergeCanvas(base, mine, theirs)
    expect(merged.nodes[0]?.x).toBe(40)
    expect(merged.nodes[1]?.text).toBe('neu')
    expect(conflicts).toEqual([])
  })

  it('nimmt Knoten auf, die beide Seiten neu angelegt haben', () => {
    const base = doc([node('a')])
    const mine = doc([node('a'), node('m')])
    const theirs = doc([node('a'), node('t')])
    const { doc: merged } = mergeCanvas(base, mine, theirs)
    expect(merged.nodes.map((n) => n.id)).toEqual(['a', 't', 'm'])
  })

  it('führt verschiedene Felder desselben Knotens zusammen', () => {
    const base = doc([node('a')])
    const mine = doc([node('a', { x: 7 })])
    const theirs = doc([node('a', { color: '3' })])
    const { doc: merged, conflicts } = mergeCanvas(base, mine, theirs)
    expect(merged.nodes[0]).toMatchObject({ x: 7, color: '3' })
    expect(conflicts).toEqual([])
  })

  it('behält beim Feldmerge die Schlüsselreihenfolge von theirs, eigene neue Schlüssel hinten', () => {
    const base = doc([node('a')])
    const mine = doc([node('a', { x: 7, label: 'L' })])
    const theirs = doc([{ id: 'a', color: '3', text: 'a', type: 'text', x: 0, y: 0, width: 100, height: 50 }])
    const { doc: merged } = mergeCanvas(base, mine, theirs)
    expect(Object.keys(merged.nodes[0] ?? {})).toEqual([
      'id',
      'color',
      'text',
      'type',
      'x',
      'y',
      'width',
      'height',
      'label'
    ])
  })

  it('lässt im selben Feld außen gewinnen und meldet den Konflikt', () => {
    const base = doc([node('a')])
    const mine = doc([node('a', { text: 'ich', x: 5 })])
    const theirs = doc([node('a', { text: 'sie' })])
    const { doc: merged, conflicts } = mergeCanvas(base, mine, theirs)
    expect(merged.nodes[0]).toMatchObject({ text: 'sie', x: 5 })
    expect(conflicts).toEqual([{ kind: 'node', id: 'a', fields: ['text'] }])
  })

  it('nimmt eine gleiche Änderung beider Seiten ohne Konflikt, auch ein beidseitig entferntes Feld', () => {
    const base = doc([node('a', { color: '1', label: 'L' })])
    const mine = doc([node('a', { color: '2', x: 5 })])
    const theirs = doc([node('a', { color: '2', y: 9 })])
    const { doc: merged, conflicts } = mergeCanvas(base, mine, theirs)
    expect(merged.nodes[0]).toEqual({
      id: 'a',
      type: 'text',
      x: 5,
      y: 9,
      width: 100,
      height: 50,
      text: 'a',
      color: '2'
    })
    expect(conflicts).toEqual([])
  })

  it('zählt ein entferntes Feld als Änderung dieses Felds', () => {
    const base = doc([node('a', { color: '1' })])
    const mine = doc([node('a', { color: '2' })])
    const theirs = doc([node('a')])
    const { doc: merged, conflicts } = mergeCanvas(base, mine, theirs)
    expect(merged.nodes[0]).not.toHaveProperty('color')
    expect(conflicts).toEqual([{ kind: 'node', id: 'a', fields: ['color'] }])
  })

  it('vergleicht styleAttributes als Ganzes', () => {
    const base = doc([node('a', { styleAttributes: { shape: 'pill' } })])
    const mine = doc([node('a', { styleAttributes: { shape: 'circle' } })])
    const theirs = doc([node('a', { styleAttributes: { border: 'dashed' } })])
    const { doc: merged, conflicts } = mergeCanvas(base, mine, theirs)
    expect(merged.nodes[0]?.styleAttributes).toEqual({ border: 'dashed' })
    expect(conflicts).toEqual([{ kind: 'node', id: 'a', fields: ['styleAttributes'] }])
  })

  it('meldet Kanten-Konflikte mit kind edge', () => {
    const nodes = [node('a'), node('b')]
    const base = doc(nodes, [edge('e', 'a', 'b')])
    const mine = doc(nodes, [{ ...edge('e', 'a', 'b'), label: 'ich' }])
    const theirs = doc(nodes, [{ ...edge('e', 'a', 'b'), label: 'sie' }])
    const { doc: merged, conflicts } = mergeCanvas(base, mine, theirs)
    expect(merged.edges[0]?.label).toBe('sie')
    expect(conflicts).toEqual([{ kind: 'edge', id: 'e', fields: ['label'] }])
  })

  it('behält einen Knoten, den eine Seite löscht und die andere ändert', () => {
    const base = doc([node('a'), node('b')])
    const mine = doc([node('b')])
    const theirs = doc([node('a', { text: 'neu' }), node('b')])
    expect(mergeCanvas(base, mine, theirs).doc.nodes.map((n) => n.text)).toEqual(['neu', 'b'])

    const mine2 = doc([node('a', { text: 'ich' }), node('b')])
    const theirs2 = doc([node('b')])
    const { doc: merged, conflicts } = mergeCanvas(base, mine2, theirs2)
    expect(merged.nodes.map((n) => n.id)).toEqual(['b', 'a'])
    expect(merged.nodes[1]?.text).toBe('ich')
    expect(conflicts).toEqual([])
  })

  it('löscht einen Knoten, den eine Seite löscht und die andere nicht anfasst', () => {
    const base = doc([node('a'), node('b'), node('c')])
    const mine = doc([node('a'), node('c', { x: 1 })])
    const theirs = doc([node('b'), node('c')])
    const { doc: merged } = mergeCanvas(base, mine, theirs)
    expect(merged.nodes.map((n) => n.id)).toEqual(['c'])
  })

  it('entfernt Kanten ohne Knoten', () => {
    const base = doc([node('a'), node('b')], [edge('e', 'a', 'b')])
    const mine = doc([node('a'), node('b', { x: 3 })], [edge('e', 'a', 'b')])
    const theirs = doc([node('a')], [edge('e', 'a', 'b')])
    const { doc: merged } = mergeCanvas(base, mine, theirs)
    expect(merged.nodes.map((n) => n.id)).toEqual(['a', 'b'])
    // b bleibt, weil eigene Änderung gewinnt; Kante bleibt damit
    expect(merged.edges).toHaveLength(1)

    const mine2 = doc([node('a'), node('b')], [edge('e', 'a', 'b')])
    const { doc: merged2 } = mergeCanvas(base, mine2, doc([node('a')], [edge('e', 'a', 'b')]))
    // mine gleich base: theirs gilt unverändert; mit eigener Kantenänderung greift das Aufräumen
    expect(merged2.nodes.map((n) => n.id)).toEqual(['a'])
    const mine3 = doc([node('a'), node('b')], [{ ...edge('e', 'a', 'b'), label: 'x' }])
    const { doc: merged3 } = mergeCanvas(base, mine3, doc([node('a')], [edge('e', 'a', 'b')]))
    expect(merged3.nodes.map((n) => n.id)).toEqual(['a'])
    expect(merged3.edges).toEqual([])
  })

  it('nimmt die Reihenfolge von außen', () => {
    const base = doc([node('a'), node('b'), node('c')])
    const mine = doc([node('a', { x: 1 }), node('b'), node('c')])
    const theirs = doc([node('c'), node('a'), node('b')])
    const { doc: merged } = mergeCanvas(base, mine, theirs)
    expect(merged.nodes.map((n) => n.id)).toEqual(['c', 'a', 'b'])
  })

  it('führt metadata und Wurzelfelder je Feld zusammen', () => {
    const base = doc([node('a')], [], { metadata: { version: '1.0-1.0', a: 1 }, foo: 1, bar: 1 })
    const mine = doc([node('a', { x: 1 })], [], { metadata: { version: '1.0-1.0', a: 2 }, foo: 2, bar: 1 })
    const theirs = doc([node('a')], [], { metadata: { version: '1.0-1.0', a: 1, b: 3 }, foo: 1, bar: 5 })
    const { doc: merged, conflicts } = mergeCanvas(base, mine, theirs)
    expect(merged.metadata).toEqual({ version: '1.0-1.0', a: 2, b: 3 })
    expect(merged['foo']).toBe(2)
    expect(merged['bar']).toBe(5)
    expect(conflicts).toEqual([])
  })

  it('gibt theirs zurück, wenn mine gleich base ist', () => {
    const base = doc([node('a')], [], { foo: 1 })
    const mine = doc([node('a')], [], { foo: 1 })
    const theirs = doc([node('a', { text: 'neu' }), node('n')], [edge('e', 'a', 'n')], { foo: 2 })
    const result = mergeCanvas(base, mine, theirs)
    expect(result.doc).toEqual(theirs)
    expect(result.conflicts).toEqual([])
  })

  it('verändert die Eingaben nicht', () => {
    const base = doc([node('a')])
    const mine = doc([node('a', { text: 'ich' })])
    const theirs = doc([node('a', { text: 'sie' })])
    const copies = [structuredClone(base), structuredClone(mine), structuredClone(theirs)]
    mergeCanvas(base, mine, theirs)
    expect([base, mine, theirs]).toEqual(copies)
  })

  it('behält geänderte metadata, wenn theirs sie löscht', () => {
    const base = doc([node('a')], [], { metadata: { version: '1.0-1.0', startNode: 'a' } })
    const mine = doc([node('a')], [], { metadata: { version: '1.0-1.0', startNode: 'b' } })
    const theirs = doc([node('a')])
    const { doc: merged } = mergeCanvas(base, mine, theirs)
    expect(merged.metadata).toEqual({ version: '1.0-1.0', startNode: 'b' })
  })

  it('verliert bei doppelten ids keinen Eintrag', () => {
    const base = doc([node('a')])
    const mine = doc([node('a', { x: 9 })])
    const theirs = doc([node('a', { text: 'first' }), node('a', { text: 'second' })])
    const { doc: merged } = mergeCanvas(base, mine, theirs)
    expect(merged.nodes.map((n) => n.text)).toEqual(['first', 'second'])
    expect(merged.nodes[0]?.x).toBe(9)
  })
})
