import { describe, expect, it } from 'vitest'
import type { CanvasNode } from '@src/shared/canvas/model'
import { mergeCanvas } from '@src/shared/canvas/merge'
import { parseCanvas } from '@src/shared/canvas/parse'
import { serializeCanvas } from '@src/shared/canvas/serialize'
import { hasEditableText, sourceRefOf, ticketExtension } from '@src/shared/canvas/source-ref'

// Über Vite eingelesen, weil shared keine Node-Module importiert.
const example = Object.values(
  import.meta.glob<string>('../../../../fixtures/whiteboards/quellen.canvas', {
    query: '?raw',
    import: 'default',
    eager: true
  })
)[0]

const node = (extra: Partial<CanvasNode>): CanvasNode => ({
  id: 'n',
  type: 'text',
  x: 0,
  y: 0,
  width: 100,
  height: 50,
  ...extra
})

describe('sourceRefOf: Bezüge auf Minimap-Quellen (whiteboard-canvas/04)', () => {
  it('liest Ticket am Dateiknoten und Session am Textknoten', () => {
    expect(sourceRefOf(node({ type: 'file', file: 'a.md', minimap: ticketExtension() }))).toEqual({ kind: 'ticket' })
    expect(sourceRefOf(node({ text: 'S', minimap: { ref: { kind: 'session', id: 'abc' } } }))).toEqual({
      kind: 'session',
      id: 'abc'
    })
  })

  it('macht aus unbekannten, unvollständigen oder falsch platzierten Bezügen gewöhnliche Knoten', () => {
    expect(sourceRefOf(node({}))).toBeUndefined()
    expect(sourceRefOf(node({ minimap: 'ticket' }))).toBeUndefined()
    expect(sourceRefOf(node({ minimap: { ref: { kind: 'studio', id: 'x' } } }))).toBeUndefined()
    expect(sourceRefOf(node({ minimap: { ref: { kind: 'session' } } }))).toBeUndefined()
    expect(sourceRefOf(node({ minimap: { ref: { kind: 'session', id: '' } } }))).toBeUndefined()
    expect(sourceRefOf(node({ minimap: ticketExtension() }))).toBeUndefined()
    expect(sourceRefOf(node({ type: 'file', minimap: ticketExtension() }))).toBeUndefined()
    expect(sourceRefOf(node({ type: 'file', file: 'a.md', minimap: { ref: { kind: 'session', id: 'a' } } }))).toBe(
      undefined
    )
  })

  it('der Text einer Sessionkarte ist nicht zu bearbeiten, der eines Textknotens schon', () => {
    expect(hasEditableText(node({ text: 'a' }))).toBe(true)
    expect(hasEditableText(node({ text: 'S', minimap: { ref: { kind: 'session', id: 'abc' } } }))).toBe(false)
    expect(hasEditableText(node({ type: 'file', file: 'a.md' }))).toBe(false)
  })

  it('neue Ticketknoten tragen nur die Art, keinen Titel, Status oder Pfad', () => {
    expect(ticketExtension()).toEqual({ ref: { kind: 'ticket' } })
  })
})

describe('lokales Beispiel fixtures/whiteboards/quellen.canvas', () => {
  it('lässt sich lesen und schreibt sich Byte für Byte zurück, samt fremder Felder unter minimap', () => {
    const read = parseCanvas(example ?? '')
    if (!read.ok) throw new Error('Beispiel nicht lesbar')
    expect(serializeCanvas(read.file)).toBe(example)
    const refs = read.file.doc.nodes.map((one) => [one.id, sourceRefOf(one)?.kind])
    expect(refs).toEqual([
      ['ticket', 'ticket'],
      ['session', 'session'],
      ['markdown', undefined],
      ['bild', undefined],
      ['fremd', undefined]
    ])
  })

  it('übernimmt beim Zusammenführen die Bezüge beider Seiten', () => {
    const read = parseCanvas(example ?? '')
    if (!read.ok) throw new Error('Beispiel nicht lesbar')
    const base = read.file.doc
    const mine = { ...base, nodes: base.nodes.map((one) => (one.id === 'ticket' ? { ...one, x: 40 } : one)) }
    const theirs = {
      ...base,
      nodes: base.nodes.map((one) => (one.id === 'session' ? { ...one, text: 'Session von außen' } : one))
    }
    const merged = mergeCanvas(base, mine, theirs).doc
    expect(merged.nodes.find((one) => one.id === 'ticket')).toMatchObject({ x: 40, minimap: ticketExtension() })
    expect(merged.nodes.find((one) => one.id === 'session')).toMatchObject({
      text: 'Session von außen',
      minimap: { ref: { kind: 'session', id: '0b8c2f4e-5d1a-4c3b-9e7f-1a2b3c4d5e6f' }, note: 'bleibt' }
    })
  })
})
