import { describe, expect, it } from 'vitest'
import type { CanvasDoc } from '@src/shared/canvas/model'
import { groupContents } from '@src/shared/canvas/geometry'
import { addStroke, strokesOf } from '@src/shared/canvas/strokes'
import { carryReferences, NEUTRAL_POLICY } from '@src/shared/whiteboards/references'

const board: CanvasDoc = {
  nodes: [
    { id: 'g', type: 'group', label: 'Rahmen', x: 0, y: 0, width: 400, height: 300 },
    {
      id: 'n',
      type: 'text',
      text: 'Idee',
      x: 20,
      y: 40,
      width: 200,
      height: 120,
      color: '3',
      minimap: { kind: 'sticky' }
    }
  ],
  edges: [],
  metadata: { minimap: { version: 1, zukunft: 1, chat: 'privat' } }
}

describe('Vorlagen und Kopien behalten Zeichnungen (whiteboard-canvas/03)', () => {
  const drawn = addStroke(board, {
    points: [10, 10, 300, 200],
    tool: 'marker',
    color: '#ffd15c',
    width: 22,
    opacity: 42,
    tip: 'flat'
  }).doc

  it('behält Haftnotizen und Striche samt Stil, Persönliches fällt weg', () => {
    const carried = carryReferences(drawn, NEUTRAL_POLICY).doc
    expect(carried.nodes).toEqual(drawn.nodes)
    expect(strokesOf(carried)).toEqual(strokesOf(drawn))
    expect(carried.metadata?.['minimap']).toMatchObject({ version: 1, zukunft: 1 })
    expect(carried.metadata?.['minimap']).not.toHaveProperty('chat')
  })

  it('ändert keine Zuordnung zu Gruppen', () => {
    expect(groupContents(drawn, 'g')).toEqual(groupContents(board, 'g'))
  })
})
