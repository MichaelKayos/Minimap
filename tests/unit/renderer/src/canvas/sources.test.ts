import { describe, expect, it } from 'vitest'
import type { CanvasDoc, CanvasNode } from '../../../../../src/shared/canvas/model'
import type { CanvasFilePreview } from '../../../../../src/shared/contract/canvas'
import { markdownSources, markerColors } from '../../../../../src/renderer/src/canvas/sources'

const node = (id: string, extra: Partial<CanvasNode> = {}): CanvasNode => ({
  id,
  type: 'text',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  ...extra
})
const textFile = (text: string): CanvasFilePreview =>
  ({ path: 'x', preview: { kind: 'text', text, truncated: false, hash: 'h' } }) as CanvasFilePreview

describe('markdownSources', () => {
  it('sammelt Textknoten und Markdown-Dateien mit Quelltext', () => {
    const doc: CanvasDoc = {
      nodes: [
        node('a', { text: 'Hallo' }),
        node('f', { type: 'file', file: 'n/x.md' }),
        node('o', { type: 'file', file: 'n/x.txt' })
      ],
      edges: []
    }
    const files = { 'n/x.md': textFile('# Titel'), 'n/x.txt': textFile('roh') }
    expect(markdownSources(doc, new Set(), files)).toEqual([
      ['n:a', 'Hallo'],
      ['f:n/x.md', '# Titel']
    ])
  })
  it('nimmt für Textknoten ohne Text einen leeren Text', () => {
    expect(markdownSources({ nodes: [node('a')], edges: [] }, new Set(), {})).toEqual([['n:a', '']])
  })
  it('lässt Versteckte und Dateien ohne gelesenen Text aus', () => {
    const doc: CanvasDoc = {
      nodes: [
        node('a', { text: 'x' }),
        node('f', { type: 'file', file: 'a.md' }),
        node('g', { type: 'file', file: 'b.md' })
      ],
      edges: []
    }
    const files = { 'b.md': { path: 'b', preview: { kind: 'none' } } as CanvasFilePreview }
    expect(markdownSources(doc, new Set(['a']), files)).toEqual([])
  })
  it('ist ohne Dokument leer', () => {
    expect(markdownSources(undefined, new Set(), {})).toEqual([])
  })
})

describe('markerColors', () => {
  it('nennt jede Farbe der Kanten einmal, Vorgaben als Farbwert', () => {
    const doc: CanvasDoc = {
      nodes: [],
      edges: [
        { id: '1', fromNode: 'a', toNode: 'b', color: '1' },
        { id: '2', fromNode: 'a', toNode: 'b', color: '1' },
        { id: '3', fromNode: 'a', toNode: 'b' },
        { id: '4', fromNode: 'a', toNode: 'b', color: '#abc' },
        { id: '5', fromNode: 'a', toNode: 'b', color: 'unsinn' }
      ]
    }
    expect(markerColors(doc, 'dark')).toEqual(['#fb464c', undefined, '#abc'])
  })
  it('ist ohne Dokument leer', () => {
    expect(markerColors(undefined, 'dark')).toEqual([])
  })
})
