import { describe, expect, it } from 'vitest'
import { dashFor, markerRef, midpoint } from '../../../../../src/renderer/src/canvas/edge-view'

describe('Kantenansicht', () => {
  it('gibt jeder gestrichelten Strichart ihr Muster, der durchgezogenen keins', () => {
    expect(dashFor('solid')).toBeUndefined()
    expect(dashFor('long-dashed')).toBe('16 9')
    expect(dashFor('short-dashed')).toBe('6 6')
    expect(dashFor('dotted')).toBe('1 7')
  })
  it('verweist nur an Enden mit Spitze auf den Marker', () => {
    expect(markerRef('c-1', 'triangle', '#f00', 'arrow')).toBe('url(#c-1-triangle-f00)')
    expect(markerRef('c-1', 'triangle', undefined, 'arrow')).toBe('url(#c-1-triangle-default)')
    expect(markerRef('c-1', 'triangle', '#f00', 'none')).toBeUndefined()
  })
  it('rechnet die Mitte zwischen zwei Punkten', () => {
    expect(midpoint({ x: 0, y: 0 }, { x: 10, y: -4 })).toEqual({ x: 5, y: -2 })
  })
})
