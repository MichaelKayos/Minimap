import { describe, expect, it } from 'vitest'
import type { CanvasEdge, CanvasNode } from '../../../../../src/shared/canvas/model'
import { messagesFor } from '../../../../../src/shared/i18n'
import {
  edgeChoices,
  edgeLabelField,
  groupNameField,
  nodeChoices
} from '../../../../../src/renderer/src/canvas/style-choices'

const texts = messagesFor('de').files.canvas.edit
const node = (id: string, extra: Partial<CanvasNode> = {}): CanvasNode => ({
  id,
  type: 'text',
  x: 0,
  y: 0,
  width: 100,
  height: 50,
  ...extra
})
const edge = (id: string, extra: Partial<CanvasEdge> = {}): CanvasEdge => ({ id, fromNode: 'a', toNode: 'b', ...extra })

describe('Auswahlfelder der Stil-Leiste', () => {
  it('meldet bei Knoten Form, Rahmen und Ausrichtung als Stil-Wert', () => {
    const fields = nodeChoices([node('a')], texts)
    expect(fields.map(({ id, label, value }) => [id, label, value])).toEqual([
      ['shape', 'Form', 'rectangle'],
      ['border', 'Rahmen', 'solid'],
      ['textAlign', 'Ausrichtung', 'left']
    ])
    expect(fields.map((field) => field.change('x'))).toEqual([
      { kind: 'nodeStyle', key: 'shape', value: 'x' },
      { kind: 'nodeStyle', key: 'border', value: 'x' },
      { kind: 'nodeStyle', key: 'textAlign', value: 'x' }
    ])
    expect(fields[1]!.options[1]).toEqual({ value: 'dashed', label: texts.borders.dashed })
  })

  it('zeigt bei Gruppen in der Auswahl nur den Rahmen', () => {
    expect(nodeChoices([node('a'), node('g', { type: 'group' })], texts).map(({ id }) => id)).toEqual(['border'])
  })

  it('meldet bei Kanten Linie, Spitze und Wegfindung als Stil-Wert, die Enden als Felder', () => {
    const fields = edgeChoices([edge('e', { fromEnd: 'arrow' }), edge('f', { fromEnd: 'arrow', toEnd: 'none' })], texts)
    expect(fields.map(({ id, value }) => [id, value])).toEqual([
      ['path', 'solid'],
      ['arrow', 'triangle'],
      ['fromEnd', 'arrow'],
      ['toEnd', undefined],
      ['pathfindingMethod', 'bezier']
    ])
    const [path, arrow, fromEnd, toEnd, pathfinding] = fields
    expect(path!.change('dotted')).toEqual({ kind: 'edgeStyle', key: 'path', value: 'dotted' })
    expect(arrow!.change('blunt')).toEqual({ kind: 'edgeStyle', key: 'arrow', value: 'blunt' })
    expect(pathfinding!.change('square')).toEqual({ kind: 'edgeStyle', key: 'pathfindingMethod', value: 'square' })
    // JSON Canvas: Am Anfang ist „keine Spitze“, am Ende „Spitze“ der Standard und fällt weg.
    expect(fromEnd!.change('arrow')).toEqual({ kind: 'edgeFields', fields: { fromEnd: 'arrow' } })
    expect(fromEnd!.change('none')).toEqual({ kind: 'edgeFields', fields: { fromEnd: undefined } })
    expect(toEnd!.change('none')).toEqual({ kind: 'edgeFields', fields: { toEnd: 'none' } })
    expect(toEnd!.change('arrow')).toEqual({ kind: 'edgeFields', fields: { toEnd: undefined } })
    expect(toEnd!.options).toEqual([
      { value: 'none', label: texts.ends.none },
      { value: 'arrow', label: texts.ends.arrow }
    ])
  })

  it('bietet das Namensfeld nur für genau eine Gruppe', () => {
    expect(groupNameField([node('g', { type: 'group', label: 'Plan' })], texts)).toEqual({
      label: texts.groupLabel,
      value: 'Plan'
    })
    expect(groupNameField([node('g', { type: 'group' })], texts)).toEqual({ label: texts.groupLabel, value: '' })
    expect(groupNameField([node('g', { type: 'group' }), node('h', { type: 'group' })], texts)).toBeUndefined()
    expect(groupNameField([node('a')], texts)).toBeUndefined()
  })

  it('zeigt die Beschriftung der Kanten, bei verschiedenen leer', () => {
    expect(edgeLabelField([edge('e', { label: 'x' }), edge('f', { label: 'x' })], texts)).toEqual({
      label: texts.edgeLabel,
      value: 'x'
    })
    expect(edgeLabelField([edge('e', { label: 'x' }), edge('f')], texts).value).toBe('')
  })
})
