import { describe, expect, it } from 'vitest'
import { mountWithApp } from '../../../../mount'
import { ARROWS } from '../../../../../../src/shared/canvas/model'
import CanvasMarkers from '../../../../../../src/renderer/src/components/canvas/CanvasMarkers.vue'

describe('CanvasMarkers', () => {
  it('legt je Farbe neun Spitzen mit eindeutiger Kennung an', () => {
    const { wrapper } = mountWithApp(CanvasMarkers, { props: { uid: 'c1', colors: [undefined, '#fb464c'] } })
    const ids = wrapper.findAll('marker').map((m) => m.attributes('id'))
    expect(ids).toHaveLength(2 * ARROWS.length)
    expect(new Set(ids).size).toBe(ids.length)
    expect(ids).toContain('c1-triangle-default')
    expect(ids).toContain('c1-blunt-fb464c')
  })

  it('zeichnet Kreise als Kreise, den stumpfen Strich als Linie und Umrisse hohl', () => {
    const { wrapper } = mountWithApp(CanvasMarkers, { props: { uid: 'c1', colors: [undefined] } })
    const marker = (arrow: string) => wrapper.get(`#c1-${arrow}-default`)
    expect(marker('circle').get('circle').classes()).toContain('solid')
    expect(marker('circle-outline').get('circle').classes()).toContain('outline')
    expect(marker('triangle').get('path').attributes('d')).toBe('M 0 0 L 10 5 L 0 10 Z')
    expect(marker('diamond-outline').get('path').classes()).toContain('outline')
    expect(marker('blunt').get('path').classes()).toContain('stroke')
    expect(marker('blunt').attributes('refX')).toBe('5')
    expect(marker('triangle').attributes('refX')).toBe('10')
  })

  it('setzt die Farbe der Kante, ohne Farbe die versteckte', () => {
    const { wrapper } = mountWithApp(CanvasMarkers, { props: { uid: 'c1', colors: [undefined, '#abc'] } })
    expect(wrapper.get('#c1-triangle-default').attributes('style')).toContain('--marker-color: var(--hidden)')
    expect(wrapper.get('#c1-triangle-abc').attributes('style')).toContain('--marker-color: #abc')
  })
})
