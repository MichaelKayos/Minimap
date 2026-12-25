import { describe, expect, it } from 'vitest'
import { setNodeFields } from '@src/shared/canvas/edit'
import { isSticky } from '@src/shared/canvas/minimap-extension'
import { parseCanvas } from '@src/shared/canvas/parse'
import { serializeCanvas } from '@src/shared/canvas/serialize'
import { addStroke, removeStrokes, strokesOf } from '@src/shared/canvas/strokes'
import type { CanvasFile } from '@src/shared/canvas/model'

// Über Vite eingelesen, weil shared keine Node-Module importiert.
const example = Object.values(
  import.meta.glob<string>('../../../../fixtures/whiteboards/zeichnen.canvas', {
    query: '?raw',
    import: 'default',
    eager: true
  })
)[0]

function read(text: string): CanvasFile {
  const parsed = parseCanvas(text)
  if (!parsed.ok) throw new Error(parsed.reason)
  return parsed.file
}

describe('Haftnotizen und Striche im Roundtrip (whiteboard-canvas/03, Entscheidung 35)', () => {
  it('schreibt das Beispiel unverändert zurück', () => {
    expect(example).toBeTypeOf('string')
    expect(serializeCanvas(read(example ?? ''))).toBe(example)
  })

  it('liest Haftnotiz, Striche mit Stil und ältere Striche ohne Stil', () => {
    const { doc } = read(example ?? '')
    expect(doc.nodes.filter(isSticky).map((n) => n.id)).toEqual(['notiz'])
    expect(strokesOf(doc).map((s) => [s.id, s.tip, s.width, s.opacity, s.color])).toEqual([
      ['stift', 'round', 4, 100, '#97baff'],
      ['marker', 'flat', 22, 42, '#ffd15c'],
      ['alt', 'round', 2, 100, undefined]
    ])
  })

  it('behält beim Zeichnen, Radieren und Ändern fremde Felder und Erweiterungen', () => {
    const file = read(example ?? '')
    const drawn = addStroke(file.doc, {
      points: [0, 0, 5, 5],
      tool: 'brush',
      color: '#47d7c1',
      width: 12,
      opacity: 100,
      tip: 'taper'
    })
    const changed = setNodeFields(removeStrokes(drawn.doc, ['alt']), ['notiz'], { text: 'Neu' })
    const again = read(serializeCanvas({ ...file, doc: changed })).doc
    expect(again.metadata).toMatchObject({ version: '1.0-1.0', fremdes: 'Feld' })
    expect(again.metadata?.['minimap']).toMatchObject({ version: 1, zukunft: { bleibt: true } })
    expect(strokesOf(again).map((s) => s.id)).toEqual(['stift', 'marker', drawn.id])
    const marker = (again.metadata?.['minimap'] as { strokes: Record<string, unknown>[] } | undefined)?.strokes[1]
    expect(marker?.['druck']).toEqual([0.4, 0.8])
    expect(again.nodes.find((n) => n.id === 'karte')?.['fremd']).toBe('bleibt')
    expect(again.nodes.find((n) => n.id === 'notiz')).toMatchObject({ text: 'Neu', minimap: { kind: 'sticky' } })
  })

  it('schützt eine neuere Erweiterung: Zeichnen und Radieren ändern nichts', () => {
    const newer = example?.replace('"minimap":{"version":1', '"minimap":{"version":2') ?? ''
    const { doc } = read(newer)
    expect(
      addStroke(doc, { points: [0, 0], tool: 'pen', color: '#fff', width: 1, opacity: 100, tip: 'round' }).doc
    ).toBe(doc)
    expect(removeStrokes(doc, ['stift'])).toBe(doc)
    expect(strokesOf(doc)).toEqual([])
  })
})
