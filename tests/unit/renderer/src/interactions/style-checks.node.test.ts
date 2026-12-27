// Ticket 48: Die lokale Prüfung der Stilauswahl ohne DOM. Überlauf zählt nur Elemente mit eigener Breite, die
// breiter sind als ihre Fläche; das Ergebnis nennt Zustand, Breite, Zahl der gemessenen Elemente und die Farbpaare.
import { describe, expect, it } from 'vitest'
import { overflowingOf, STYLE_STATES, STYLE_WIDTHS, styleCheckOf } from '@src/renderer/src/interactions/style-checks'

const look = { layout: 'dashboard', palette: 'paper', typeface: 'serif', density: 'airy' } as const

describe('Stilauswahl: Prüfung', () => {
  it('hat fünf Zustände und zwei feste Breiten', () => {
    expect(STYLE_STATES).toEqual(['ready', 'empty', 'loading', 'error', 'long'])
    expect(STYLE_WIDTHS).toEqual({ wide: 640, narrow: 320 })
  })

  it('zählt Überlauf über einem Pixel Rundung; verborgene Elemente ohne Breite zählen nicht', () => {
    expect(
      overflowingOf([
        { scrollWidth: 320, clientWidth: 320 },
        { scrollWidth: 321, clientWidth: 320 },
        { scrollWidth: 400, clientWidth: 320 },
        { scrollWidth: 50, clientWidth: 0 }
      ])
    ).toBe(1)
  })

  it('nennt den Messumfang: Zustand, Breite, Breite der Probe, gemessene Elemente und zwei Farbpaare', () => {
    const check = styleCheckOf(look, { state: 'long', width: 'narrow' }, [
      { scrollWidth: 320, clientWidth: 320 },
      { scrollWidth: 360, clientWidth: 296 },
      { scrollWidth: 0, clientWidth: 0 }
    ])
    expect(check).toMatchObject({
      state: 'long',
      width: 'narrow',
      overflow: { width: 320, checked: 2, overflowing: 1 }
    })
    expect(check.contrast.map((pair) => pair.pair)).toEqual(['text', 'accent'])
  })
})
