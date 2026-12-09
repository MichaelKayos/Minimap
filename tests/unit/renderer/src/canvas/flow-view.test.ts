import { describe, expect, it } from 'vitest'
import type { CanvasDoc, CanvasNode } from '../../../../../src/shared/canvas/model'
import { collapsedGroups, keepSelected, viewRect } from '../../../../../src/renderer/src/canvas/flow'

const node = (id: string, extra: Partial<CanvasNode> = {}): CanvasNode => ({
  id,
  type: 'text',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  ...extra
})

describe('collapsedGroups', () => {
  it('nennt nur eingeklappte Gruppen', () => {
    const doc: CanvasDoc = {
      nodes: [
        node('g1', { type: 'group', collapsed: true }),
        node('g2', { type: 'group' }),
        node('t', { collapsed: true })
      ],
      edges: []
    }
    expect([...collapsedGroups(doc)]).toEqual(['g1'])
  })
  it('ist ohne Dokument leer', () => {
    expect(collapsedGroups(undefined).size).toBe(0)
  })
})

describe('keepSelected', () => {
  it('übernimmt die Auswahl des alten Stands in den neuen', () => {
    const next = [{ id: 'a' }, { id: 'b', note: 1 }, { id: 'c' }]
    const current = [
      { id: 'b', selected: true },
      { id: 'c', selected: false }
    ]
    expect(keepSelected<{ id: string; selected?: boolean }>(next, current)).toEqual([
      { id: 'a' },
      { id: 'b', note: 1, selected: true },
      { id: 'c' }
    ])
  })
  it('gibt ohne Auswahl den neuen Stand selbst zurück', () => {
    const next = [{ id: 'a' }]
    expect(keepSelected(next, [{ id: 'a' }])).toBe(next)
  })
  it('vergisst Gewähltes, das es nicht mehr gibt', () => {
    expect(keepSelected([{ id: 'a' }], [{ id: 'weg', selected: true }])).toEqual([{ id: 'a' }])
  })
})

describe('viewRect', () => {
  it('rechnet Verschiebung und Zoom in Canvas-Koordinaten um', () => {
    expect(viewRect({ x: -100, y: 50, zoom: 2 }, { width: 800, height: 600 })).toEqual({
      x: 50,
      y: -25,
      width: 400,
      height: 300
    })
  })
  it('gibt `undefined`, solange die Fläche nicht gemessen ist', () => {
    expect(viewRect({ x: 0, y: 0, zoom: 1 }, { width: 0, height: 600 })).toBeUndefined()
    expect(viewRect({ x: 0, y: 0, zoom: 1 }, { width: 800, height: 0 })).toBeUndefined()
    expect(viewRect({ x: 0, y: 0, zoom: 0 }, { width: 800, height: 600 })).toBeUndefined()
  })
})
