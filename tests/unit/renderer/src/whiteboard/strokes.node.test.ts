import { describe, expect, it } from 'vitest'
import { extended, longEnough } from '@src/renderer/src/whiteboard/strokes'

describe('Whiteboard: Striche aus der Maus', () => {
  it('der Stift sammelt Punkte, der Pfeil kennt nur Anfang und Ende', () => {
    expect(extended('pen', [0, 0, 5, 5], { x: 9, y: 9 })).toEqual([0, 0, 5, 5, 9, 9])
    expect(extended('arrow', [0, 0, 5, 5], { x: 9, y: 9 })).toEqual([0, 0, 9, 9])
    expect(extended('arrow', [0, 0], { x: 9, y: 9 })).toEqual([0, 0, 9, 9])
  })

  it('ein Klick mit zitternder Hand ist kein Strich', () => {
    expect(longEnough([10, 10])).toBe(false)
    expect(longEnough([10, 10, 13, 8])).toBe(false)
    expect(longEnough([10, 10, 15, 10])).toBe(true)
    // Auch wer zum Anfang zurückkehrt, hat gezeichnet.
    expect(longEnough([10, 10, 10, 60, 10, 10])).toBe(true)
  })
})
