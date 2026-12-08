import { describe, expect, it } from 'vitest'
import { ARROWS } from '../../../../../src/shared/canvas/model'
import { markerRefX, markerShape, markerTip } from '../../../../../src/renderer/src/canvas/marker-shapes'

describe('Pfeilspitzen', () => {
  it('kennt eine Form für jede Art', () => {
    for (const arrow of ARROWS) expect(markerShape(arrow)).toBeDefined()
    expect(ARROWS).toHaveLength(9)
  })
  it('zeichnet Kreise als Kreise und alles andere als Pfad', () => {
    expect(markerShape('circle')).toEqual({ element: 'circle', r: 4.2, fill: 'solid' })
    expect(markerShape('circle-outline')).toEqual({ element: 'circle', r: 3.8, fill: 'outline' })
    expect(markerShape('triangle')).toMatchObject({ element: 'path', fill: 'solid' })
  })
  it('füllt Umrisse nicht und zeichnet den stumpfen Strich nur als Linie', () => {
    expect(markerShape('triangle-outline').fill).toBe('outline')
    expect(markerShape('diamond-outline').fill).toBe('outline')
    expect(markerShape('blunt')).toEqual({ element: 'path', d: 'M 5 0 L 5 10', fill: 'stroke' })
  })
  it('setzt die Spitze an den Rand, nur der stumpfe Strich sitzt in der Mitte', () => {
    expect(markerRefX('blunt')).toBe(5)
    for (const arrow of ARROWS.filter((a) => a !== 'blunt')) expect(markerRefX(arrow)).toBe(10)
  })
  it('liefert je Spitze Tag, Attribute und Aussehen für die Vorlage', () => {
    expect(markerTip('circle')).toEqual({ tag: 'circle', attrs: { cx: '5', cy: '5', r: '4.2' }, look: 'solid' })
    expect(markerTip('blunt')).toEqual({ tag: 'path', attrs: { d: 'M 5 0 L 5 10' }, look: 'stroke' })
  })
})
