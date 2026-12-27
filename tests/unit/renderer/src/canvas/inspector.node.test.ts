import { describe, expect, it } from 'vitest'
import type { CanvasDoc, CanvasEdge, CanvasNode } from '@src/shared/canvas/model'
import {
  applyGeometry,
  geometryOf,
  inspectorSubject,
  MIN_NODE_SIZE,
  nodeEdges,
  readGeometry
} from '@src/renderer/src/canvas/inspector'

const node = (id: string, extra: Partial<CanvasNode> = {}): CanvasNode => ({
  id,
  type: 'text',
  x: 0,
  y: 0,
  width: 100,
  height: 50,
  ...extra
})
const edge = (id: string, fromNode: string, toNode: string): CanvasEdge => ({ id, fromNode, toNode })

const doc: CanvasDoc = {
  nodes: [
    node('g', { type: 'group', x: 0, y: 0, width: 400, height: 300, label: 'Release' }),
    node('a', { x: 10, y: 10, text: 'Eins' }),
    node('b', { x: 600, y: 0, text: 'Zwei' })
  ],
  edges: [edge('e', 'a', 'b')]
}
const none = { nodes: [], edges: [] }

describe('Inspektor: Gegenstand je Auswahl', () => {
  it('ohne Auswahl das Board mit seinen Zahlen', () => {
    expect(inspectorSubject(doc, none)).toEqual({ kind: 'board', nodes: 3, edges: 1 })
  })

  it('eine Karte als Element mit ihren Verbindungen', () => {
    const subject = inspectorSubject(doc, { nodes: ['a'], edges: [] })
    expect(subject.kind).toBe('node')
    expect(subject.kind === 'node' && subject.node.id).toBe('a')
    expect(subject.kind === 'node' && subject.links.map((l) => [l.edge.id, l.other?.id])).toEqual([['e', 'b']])
  })

  it('ein Gruppenknoten als Gruppe mit dem, was in ihm liegt', () => {
    const subject = inspectorSubject(doc, { nodes: ['g'], edges: [] })
    expect(subject.kind).toBe('group')
    expect(subject.kind === 'group' && subject.members.map((n) => n.id)).toEqual(['a'])
  })

  it('eine Kante als Verbindung mit beiden Enden', () => {
    const subject = inspectorSubject(doc, { nodes: [], edges: ['e'] })
    expect(subject.kind === 'edge' && [subject.edge.id, subject.from?.id, subject.to?.id]).toEqual(['e', 'a', 'b'])
  })

  it('mehrere Elemente, auch Karte und Kante, als Mehrfachauswahl', () => {
    const subject = inspectorSubject(doc, { nodes: ['a', 'b'], edges: ['e'] })
    expect(subject.kind === 'many' && [subject.nodes.length, subject.edges.length]).toEqual([2, 1])
    expect(inspectorSubject(doc, { nodes: ['a'], edges: ['e'] }).kind).toBe('many')
  })

  it('verschwundene Auswahl gilt als keine', () => {
    expect(inspectorSubject(doc, { nodes: ['weg'], edges: [] }).kind).toBe('board')
  })

  it('nodeEdges nennt nur die Kanten am Knoten', () => {
    expect(nodeEdges(doc, 'g')).toEqual([])
    expect(nodeEdges(doc, 'b').map((e) => e.id)).toEqual(['e'])
  })
})

describe('Inspektor: Position und Größe', () => {
  it('liest ganze Zahlen und hält die Mindestgröße', () => {
    const current = geometryOf(doc.nodes[1]!)
    expect(readGeometry({ x: '12', y: '-4', width: '180.4', height: '70' }, current)).toEqual({
      x: 12,
      y: -4,
      width: 180,
      height: 70
    })
    expect(readGeometry({ x: '1', y: '1', width: '2', height: '3' }, current)).toEqual({
      x: 1,
      y: 1,
      width: MIN_NODE_SIZE.width,
      height: MIN_NODE_SIZE.height
    })
  })

  it('ein leeres oder ungültiges Feld behält den alten Wert', () => {
    const current = geometryOf(doc.nodes[1]!)
    expect(readGeometry({ x: '', y: 'abc', width: '100', height: '50' }, current)).toEqual(current)
  })

  it('setzt Position und Größe eines Elements', () => {
    const next = applyGeometry(doc, 'a', { x: 20, y: 30, width: 160, height: 80 })
    expect(next.nodes.find((n) => n.id === 'a')).toMatchObject({ x: 20, y: 30, width: 160, height: 80 })
    expect(next.nodes.find((n) => n.id === 'b')).toEqual(doc.nodes[2])
  })

  it('eine Gruppe nimmt beim Verschieben ihren Inhalt mit, beim Vergrößern nicht', () => {
    const moved = applyGeometry(doc, 'g', { x: 100, y: 50, width: 400, height: 300 })
    expect(moved.nodes.find((n) => n.id === 'a')).toMatchObject({ x: 110, y: 60 })
    const grown = applyGeometry(doc, 'g', { x: 0, y: 0, width: 500, height: 300 })
    expect(grown.nodes.find((n) => n.id === 'a')).toMatchObject({ x: 10, y: 10 })
  })

  it('ohne Änderung bleibt das Dokument dasselbe', () => {
    expect(applyGeometry(doc, 'a', geometryOf(doc.nodes[1]!))).toBe(doc)
    expect(applyGeometry(doc, 'weg', { x: 1, y: 1, width: 100, height: 100 })).toBe(doc)
  })
})
