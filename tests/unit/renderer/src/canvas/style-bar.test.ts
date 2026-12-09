import { describe, expect, it } from 'vitest'
import type { CanvasEdge, CanvasNode } from '../../../../../src/shared/canvas/model'
import {
  common,
  edgeBarState,
  fromEndField,
  labelValue,
  nodeBarState,
  toEndField
} from '../../../../../src/renderer/src/canvas/style-bar'

const node = (id: string, extra: Partial<CanvasNode> = {}): CanvasNode => ({
  id,
  type: 'text',
  x: 0,
  y: 0,
  width: 10,
  height: 10,
  ...extra
})
const edge = (id: string, extra: Partial<CanvasEdge> = {}): CanvasEdge => ({ id, fromNode: 'a', toNode: 'b', ...extra })

describe('common', () => {
  it('gibt den gemeinsamen Wert, sonst nichts', () => {
    expect(common([1, 1, 1], (n) => n)).toBe(1)
    expect(common([1, 2], (n) => n)).toBeUndefined()
    expect(common([] as number[], (n) => n)).toBeUndefined()
  })
  it('unterscheidet auch den leeren Wert von keinem', () => {
    expect(common(['', ''], (s) => s)).toBe('')
  })
})

describe('nodeBarState', () => {
  it('zeigt die Standardwerte eines Knotens ohne Stil', () => {
    expect(nodeBarState([node('a')])).toMatchObject({
      color: '',
      shape: 'rectangle',
      border: 'solid',
      align: 'left',
      hasShape: true,
      group: undefined
    })
  })
  it('lässt bei verschiedenen Werten die Anzeige leer', () => {
    const state = nodeBarState([
      node('a', { color: '1' }),
      node('b', { color: '2', styleAttributes: { shape: 'pill' } })
    ])
    expect(state.color).toBeUndefined()
    expect(state.shape).toBeUndefined()
    expect(state.border).toBe('solid')
  })
  it('behandelt Gruppen: keine Form, die Gruppe nur allein', () => {
    const group = node('g', { type: 'group', label: 'Plan' })
    expect(nodeBarState([group])).toMatchObject({ hasShape: false, group })
    expect(nodeBarState([group, node('a')])).toMatchObject({ hasShape: false, group: undefined })
    expect(nodeBarState([group, node('h', { type: 'group' })]).group).toBeUndefined()
  })
  it('hat ohne Auswahl nichts zu zeigen', () => {
    expect(nodeBarState([])).toMatchObject({ color: undefined, shape: undefined, hasShape: true, group: undefined })
  })
})

describe('edgeBarState', () => {
  it('zeigt die Standardwerte einer Kante', () => {
    expect(edgeBarState([edge('e')])).toEqual({
      color: '',
      path: 'solid',
      arrow: 'triangle',
      fromEnd: 'none',
      toEnd: 'arrow',
      pathfinding: 'bezier',
      label: ''
    })
  })
  it('lässt verschiedene Beschriftungen und Enden leer', () => {
    const state = edgeBarState([edge('e', { label: 'a', toEnd: 'none' }), edge('f', { label: 'b' })])
    expect(state.label).toBeUndefined()
    expect(state.toEnd).toBeUndefined()
    expect(state.fromEnd).toBe('none')
  })
})

describe('Felder', () => {
  it('schreibt den Pfeil am Anfang nur, wenn er gewählt ist', () => {
    expect(fromEndField('arrow')).toEqual({ fromEnd: 'arrow' })
    expect(fromEndField('none')).toEqual({ fromEnd: undefined })
  })
  it('schreibt „keiner“ am Ende nur, wenn er gewählt ist', () => {
    expect(toEndField('none')).toEqual({ toEnd: 'none' })
    expect(toEndField('arrow')).toEqual({ toEnd: undefined })
  })
  it('macht aus einem leeren Feld keine Beschriftung', () => {
    expect(labelValue('')).toBeUndefined()
    expect(labelValue('Ja')).toBe('Ja')
    expect(labelValue(' ')).toBe(' ')
  })
})
