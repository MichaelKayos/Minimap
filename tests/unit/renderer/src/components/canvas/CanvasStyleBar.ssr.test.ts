import { describe, expect, it } from 'vitest'
import type { CanvasEdge, CanvasNode } from '../../../../../../src/shared/canvas/model'
import { renderHtml } from '../render.testutil'
import CanvasStyleBar from '../../../../../../src/renderer/src/components/canvas/CanvasStyleBar.vue'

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

/** Beschriftung und Wert jedes Felds der Leiste, in Reihenfolge; `''`: verschiedene Werte. */
function fields(html: string): [string, string][] {
  return [
    ...html.matchAll(/<label class="field">\n<span>([^<]*)<\/span>\n<(?:select|input type="text") value="([^"]*)"/g)
  ].map((m) => [m[1]!, m[2]!])
}

/** Die gedrückten Farbfelder. */
function pressed(html: string): string[] {
  return [...html.matchAll(/<button type="button" class="swatch[^"]*"[^>]*aria-pressed="true" title="([^"]*)"/g)].map(
    (m) => m[1]!
  )
}

describe('CanvasStyleBar', () => {
  it('zeigt für Knoten Farbe, Form, Rahmen und Ausrichtung mit dem gemeinsamen Wert', async () => {
    const nodes = [
      node('a', { color: '2', styleAttributes: { shape: 'pill', border: 'dashed' } }),
      node('b', { color: '2', styleAttributes: { shape: 'pill' } })
    ]
    const html = await renderHtml(CanvasStyleBar, { nodes, edges: [] })
    expect(fields(html)).toEqual([
      ['Form', 'pill'],
      ['Rahmen', ''],
      ['Ausrichtung', 'left']
    ])
    expect(pressed(html)).toEqual(['Orange'])
    // Bei verschiedenen Werten ist nichts gewählt: ein leerer, versteckter Eintrag.
    expect(html.match(/<option value="" disabled hidden>/g)).toHaveLength(1)
    expect(html).not.toContain('class="divider"')
    expect(html).not.toContain('Richtung umdrehen')
    expect(html).toContain('<button type="button" class="button remove">Löschen</button>')
  })

  it('zeigt für eine Gruppe den Namen und keine Form, für mehrere Gruppen keinen Namen', async () => {
    const one = await renderHtml(CanvasStyleBar, { nodes: [node('g', { type: 'group', label: 'Plan' })], edges: [] })
    expect(fields(one)).toEqual([
      ['Rahmen', 'solid'],
      ['Name der Gruppe', 'Plan']
    ])
    expect(pressed(one)).toEqual(['Keine Farbe'])
    const two = await renderHtml(CanvasStyleBar, {
      nodes: [node('g', { type: 'group', label: 'Plan' }), node('h', { type: 'group' })],
      edges: []
    })
    expect(fields(two)).toEqual([['Rahmen', 'solid']])
  })

  it('zeigt für eine Kante alle Felder und Umdrehen', async () => {
    const edges = [
      edge('e', {
        color: '6',
        label: 'L',
        fromEnd: 'arrow',
        toEnd: 'none',
        styleAttributes: { path: 'dotted', arrow: 'diamond', pathfindingMethod: 'square' }
      })
    ]
    const html = await renderHtml(CanvasStyleBar, { nodes: [], edges })
    expect(fields(html)).toEqual([
      ['Linie', 'dotted'],
      ['Spitze', 'diamond'],
      ['Anfang', 'arrow'],
      ['Ende', 'none'],
      ['Wegfindung', 'square'],
      ['Beschriftung der Kante', 'L']
    ])
    expect(pressed(html)).toEqual(['Violett'])
    expect(html).toContain('<button type="button" class="button">Richtung umdrehen</button>')
  })

  it('trennt Knoten und Kanten und zeigt bei verschiedenen Werten leere Felder', async () => {
    const nodes = [
      node('a', { color: '1' }),
      node('b', { type: 'file', file: 'x.md', styleAttributes: { border: 'dotted', textAlign: 'center' } })
    ]
    const edges = [
      edge('e', { label: 'A', toEnd: 'none' }),
      edge('f', { styleAttributes: { path: 'dotted', arrow: 'blunt', pathfindingMethod: 'direct' } })
    ]
    const html = await renderHtml(CanvasStyleBar, { nodes, edges })
    expect(fields(html)).toEqual([
      ['Form', 'rectangle'],
      ['Rahmen', ''],
      ['Ausrichtung', ''],
      ['Linie', ''],
      ['Spitze', ''],
      ['Anfang', 'none'],
      ['Ende', ''],
      ['Wegfindung', ''],
      ['Beschriftung der Kante', '']
    ])
    // Knoten mit verschiedenen Farben: keine gedrückt; Kanten ohne Farbe: „Keine Farbe“.
    expect(pressed(html)).toEqual(['Keine Farbe'])
    expect(html.indexOf('class="divider"')).toBeGreaterThan(html.indexOf('Ausrichtung'))
    expect(html.indexOf('class="divider"')).toBeLessThan(html.indexOf('Linie'))
    expect(html).not.toContain('Richtung umdrehen')
  })
})
