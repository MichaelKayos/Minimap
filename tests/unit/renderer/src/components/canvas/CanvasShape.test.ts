import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import CanvasShape from '../../../../../../src/renderer/src/components/canvas/CanvasShape.vue'

describe('CanvasShape', () => {
  it('zeichnet das Rechteck mit abgerundeten Ecken im Rahmen von 1', () => {
    const { wrapper } = mountWithApp(CanvasShape, { props: { shape: 'rectangle', width: 200, height: 100 } })
    expect(wrapper.get('svg').attributes('viewBox')).toBe('0 0 200 100')
    expect(wrapper.get('svg').attributes('aria-hidden')).toBe('true')
    expect(wrapper.get('rect').attributes()).toMatchObject({ x: '1', y: '1', width: '198', height: '98', rx: '8' })
  })

  it('zeichnet den Kreis als Ellipse und andere Formen als Pfad', () => {
    const circle = mountWithApp(CanvasShape, { props: { shape: 'circle', width: 200, height: 100 } }).wrapper
    expect(circle.get('ellipse').attributes()).toMatchObject({ cx: '100', cy: '50', rx: '99', ry: '49' })
    const diamond = mountWithApp(CanvasShape, { props: { shape: 'diamond', width: 100, height: 50 } }).wrapper
    expect(diamond.get('path').attributes('d')).toBe('M 50 1 L 99 25 L 50 49 L 1 25 Z')
  })

  it('rechnet mit mindestens 4 in jeder Richtung', () => {
    const { wrapper } = mountWithApp(CanvasShape, { props: { shape: 'rectangle', width: 0, height: 1 } })
    expect(wrapper.get('svg').attributes('viewBox')).toBe('0 0 4 4')
  })
})
