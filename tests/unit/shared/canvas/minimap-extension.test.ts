import { describe, expect, it } from 'vitest'
import type { CanvasDoc, CanvasNode } from '@src/shared/canvas/model'
import {
  MINIMAP_VERSION,
  boardEntry,
  boardExtension,
  extensionWritable,
  isSticky,
  itemEntry,
  withBoardEntry,
  withItemEntry
} from '@src/shared/canvas/minimap-extension'

const doc = (metadata?: CanvasDoc['metadata']): CanvasDoc => ({
  nodes: [],
  edges: [],
  ...(metadata ? { metadata } : {})
})
const node = (extra: Partial<CanvasNode>): CanvasNode => ({
  id: 'n',
  type: 'text',
  x: 0,
  y: 0,
  width: 1,
  height: 1,
  ...extra
})

describe('Erweiterung des Boards unter metadata.minimap (whiteboard-canvas/03, Entscheidung 35)', () => {
  it('liest fehlende, eigene und ältere Erweiterungen als beschreibbar', () => {
    expect(boardExtension(doc())).toEqual({ extension: undefined })
    expect(boardExtension(doc({ minimap: { version: 1, strokes: [] } }))).toEqual({
      extension: { version: 1, strokes: [] }
    })
    // Ohne Version: wie die eigene, Fremdes bleibt dabei.
    expect(extensionWritable(doc({ minimap: { strokes: [], neu: 1 } }))).toBe(true)
  })

  it('schützt neuere Versionen und unlesbare Formen', () => {
    expect(boardExtension(doc({ minimap: { version: MINIMAP_VERSION + 1 } }))).toEqual({ reason: 'newerVersion' })
    expect(boardExtension(doc({ minimap: 'kaputt' }))).toEqual({ reason: 'invalid' })
    expect(boardExtension(doc({ minimap: { version: 1, strokes: 'x' } }))).toEqual({ reason: 'invalid' })
    expect(boardExtension(doc({ minimap: { version: 0.5 } }))).toEqual({ reason: 'invalid' })
    expect(boardEntry(doc({ minimap: { version: 9, strokes: [1] } }), 'strokes')).toBeUndefined()
  })

  it('setzt einen Eintrag mit Version vorn und lässt fremde Schlüssel stehen', () => {
    const before = doc({ version: '1.0-1.0', minimap: { zukunft: true }, fremd: 'x' })
    const next = withBoardEntry(before, 'strokes', [{ id: 'a' }])
    expect(next.metadata).toEqual({
      version: '1.0-1.0',
      minimap: { version: 1, zukunft: true, strokes: [{ id: 'a' }] },
      fremd: 'x'
    })
    expect(Object.keys(next.metadata?.['minimap'] as object)).toEqual(['version', 'zukunft', 'strokes'])
    expect(before.metadata?.['minimap']).toEqual({ zukunft: true })
  })

  it('räumt eine leere Erweiterung und ein dann leeres metadata weg', () => {
    const drawn = withBoardEntry(doc(), 'strokes', [{ id: 'a' }])
    expect(drawn.metadata).toEqual({ minimap: { version: 1, strokes: [{ id: 'a' }] } })
    expect(withBoardEntry(drawn, 'strokes', undefined)).toEqual(doc())
    const kept = withBoardEntry(doc({ fremd: 1, minimap: { strokes: [] } }), 'strokes', undefined)
    expect(kept.metadata).toEqual({ fremd: 1 })
  })

  it('schreibt nichts in eine geschützte Erweiterung', () => {
    const newer = doc({ minimap: { version: 2, strokes: [] } })
    expect(withBoardEntry(newer, 'strokes', [{ id: 'a' }])).toBe(newer)
  })
})

describe('Einträge an Knoten und Kanten', () => {
  it('ergänzt neben ref, ohne andere Schlüssel zu ersetzen', () => {
    const ticket = node({ type: 'file', file: 'a.md', minimap: { ref: { kind: 'ticket' }, x: 1 } })
    const next = withItemEntry(ticket, 'kind', 'sticky')
    expect(next['minimap']).toEqual({ ref: { kind: 'ticket' }, x: 1, kind: 'sticky' })
    expect(withItemEntry(next, 'kind', undefined)['minimap']).toEqual({ ref: { kind: 'ticket' }, x: 1 })
    expect('minimap' in withItemEntry(node({ minimap: { kind: 'sticky' } }), 'kind', undefined)).toBe(false)
  })

  it('erkennt die Haftnotiz nur am Textknoten', () => {
    expect(isSticky(node({ minimap: { kind: 'sticky' } }))).toBe(true)
    expect(isSticky(node({ type: 'file', minimap: { kind: 'sticky' } }))).toBe(false)
    expect(isSticky(node({ minimap: { kind: 7 } }))).toBe(false)
    expect(itemEntry(node({ minimap: 'x' }), 'kind')).toBeUndefined()
  })
})
