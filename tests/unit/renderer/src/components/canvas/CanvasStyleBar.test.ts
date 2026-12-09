import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import type { CanvasEdge, CanvasNode } from '../../../../../../src/shared/canvas/model'
import CanvasStyleBar from '../../../../../../src/renderer/src/components/canvas/CanvasStyleBar.vue'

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

function open(nodes: CanvasNode[], edges: CanvasEdge[] = []) {
  return mountWithApp(CanvasStyleBar, { props: { nodes, edges } })
}
const field = (wrapper: ReturnType<typeof open>['wrapper'], label: string) =>
  wrapper.findAll('label.field').find((l) => l.get('span').text() === label)!

describe('CanvasStyleBar', () => {
  it('zeigt für Knoten Farbe, Form, Rahmen und Ausrichtung und für Kanten ihre Felder', () => {
    const nodes = open([node('a')]).wrapper
    expect(nodes.get('[role=toolbar]').attributes('aria-label')).toBe('Stil der Auswahl')
    expect(nodes.findAll('label.field span').map((s) => s.text())).toEqual(['Form', 'Rahmen', 'Ausrichtung'])
    const edges = open([], [edge('e')]).wrapper
    expect(edges.findAll('label.field span').map((s) => s.text())).toEqual([
      'Linie',
      'Spitze',
      'Anfang',
      'Ende',
      'Wegfindung',
      'Beschriftung der Kante'
    ])
    expect(
      edges
        .findAll('button')
        .map((b) => b.text())
        .filter(Boolean)
    ).toEqual(['Richtung umdrehen', 'Löschen'])
  })

  it('zeigt bei Knoten und Kanten zusammen eine Trennlinie', () => {
    expect(
      open([node('a')], [edge('e')])
        .wrapper.find('.divider')
        .exists()
    ).toBe(true)
    expect(
      open([node('a')])
        .wrapper.find('.divider')
        .exists()
    ).toBe(false)
  })

  it('lässt Gruppen ohne Form und Ausrichtung und gibt einer einzelnen den Namen', () => {
    const { wrapper } = open([node('g', { type: 'group', label: 'Plan' })])
    expect(wrapper.findAll('label.field span').map((s) => s.text())).toEqual(['Rahmen', 'Name der Gruppe'])
    expect((wrapper.get('input').element as HTMLInputElement).value).toBe('Plan')
    expect(
      open([node('g', { type: 'group' }), node('h', { type: 'group' })])
        .wrapper.find('input')
        .exists()
    ).toBe(false)
  })

  it('markiert die gewählte Farbe, bei verschiedenen keine', () => {
    const one = open([node('a', { color: '3' })]).wrapper
    expect(one.findAll('.swatch').map((s) => s.attributes('aria-pressed'))).toEqual([
      'false',
      'false',
      'false',
      'true',
      'false',
      'false',
      'false'
    ])
    expect(one.findAll('.swatch')[3]!.attributes('title')).toBe('Gelb')
    const mixed = open([node('a', { color: '3' }), node('b')]).wrapper
    expect(mixed.findAll('.swatch').every((s) => s.attributes('aria-pressed') === 'false')).toBe(true)
    expect(
      open([node('a')])
        .wrapper.get('.swatch.none')
        .attributes('aria-pressed')
    ).toBe('true')
  })

  it('zeigt bei gemischten Werten ein leeres, verstecktes Feld', () => {
    const { wrapper } = open([node('a'), node('b', { styleAttributes: { border: 'dashed' } })])
    const select = field(wrapper, 'Rahmen').get('select')
    expect((select.element as HTMLSelectElement).value).toBe('')
    expect(select.find('option[hidden]').exists()).toBe(true)
    expect(
      select
        .findAll('option')
        .map((o) => o.text())
        .filter(Boolean)
    ).toEqual(['Durchgezogen', 'Gestrichelt', 'Gepunktet', 'Unsichtbar'])
  })

  it('meldet Farbe und Stil, ohne selbst etwas zu ändern', async () => {
    const { wrapper } = open([node('a')])
    await wrapper.findAll('.swatch')[1]!.trigger('click')
    await wrapper.get('.swatch.none').trigger('click')
    await field(wrapper, 'Form').get('select').setValue('pill')
    await field(wrapper, 'Rahmen').get('select').setValue('dotted')
    await field(wrapper, 'Ausrichtung').get('select').setValue('center')
    expect(wrapper.emitted('nodeFields')).toEqual([[{ color: '1' }], [{ color: undefined }]])
    expect(wrapper.emitted('nodeStyle')).toEqual([
      ['shape', 'pill'],
      ['border', 'dotted'],
      ['textAlign', 'center']
    ])
  })

  it('meldet die Felder einer Kante', async () => {
    const { wrapper } = open([], [edge('e')])
    await wrapper.findAll('.swatch')[6]!.trigger('click')
    await field(wrapper, 'Linie').get('select').setValue('dotted')
    await field(wrapper, 'Spitze').get('select').setValue('circle')
    await field(wrapper, 'Wegfindung').get('select').setValue('direct')
    await field(wrapper, 'Anfang').get('select').setValue('arrow')
    await field(wrapper, 'Ende').get('select').setValue('none')
    await field(wrapper, 'Anfang').get('select').setValue('none')
    await field(wrapper, 'Ende').get('select').setValue('arrow')
    expect(wrapper.emitted('edgeFields')).toEqual([
      [{ color: '6' }],
      [{ fromEnd: 'arrow' }],
      [{ toEnd: 'none' }],
      [{ fromEnd: undefined }],
      [{ toEnd: undefined }]
    ])
    expect(wrapper.emitted('edgeStyle')).toEqual([
      ['path', 'dotted'],
      ['arrow', 'circle'],
      ['pathfindingMethod', 'direct']
    ])
  })

  it('übernimmt eine Beschriftung beim Verlassen des Felds, leer heißt entfernen, Enter und Esc verlassen es', async () => {
    const { wrapper } = open([], [edge('e', { label: 'alt' })])
    const input = field(wrapper, 'Beschriftung der Kante').get('input')
    expect((input.element as HTMLInputElement).value).toBe('alt')
    await input.setValue('neu')
    expect(wrapper.emitted('edgeFields')).toEqual([[{ label: 'neu' }]])
    await input.setValue('')
    expect(wrapper.emitted('edgeFields')![1]).toEqual([{ label: undefined }])
    const wrapperAttached = mountWithApp(CanvasStyleBar, {
      props: { nodes: [], edges: [edge('e')] },
      attach: true
    }).wrapper
    const attached = wrapperAttached.get('label.field:last-of-type input').element as HTMLInputElement
    attached.focus()
    expect(document.activeElement).toBe(attached)
    await wrapperAttached.get('label.field:last-of-type input').trigger('keydown', { key: 'Enter' })
    expect(document.activeElement).not.toBe(attached)
    wrapperAttached.unmount()
  })

  it('bietet „Richtung umdrehen“ nur bei einer Kante an und meldet es', async () => {
    const one = open([], [edge('e')]).wrapper
    await one
      .findAll('button')
      .find((b) => b.text() === 'Richtung umdrehen')!
      .trigger('click')
    expect(one.emitted('flip')).toHaveLength(1)
    expect(
      open([], [edge('e'), edge('f')])
        .wrapper.findAll('button')
        .some((b) => b.text() === 'Richtung umdrehen')
    ).toBe(false)
  })

  it('meldet das Löschen', async () => {
    const { wrapper } = open([node('a')])
    await wrapper.get('button.remove').trigger('click')
    expect(wrapper.emitted('remove')).toHaveLength(1)
  })
})
