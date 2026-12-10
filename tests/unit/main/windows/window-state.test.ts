import { describe, expect, it } from 'vitest'
import { DEFAULT_SIZE, MIN_SIZE, restoredState } from '../../../../src/main/windows/window-state'

const screen = { x: 0, y: 0, width: 1920, height: 1040 }
const right = { x: 1920, y: 0, width: 1280, height: 984 }

describe('restoredState', () => {
  it('stellt Größe, Lage und „maximiert“ wieder her', () => {
    expect(restoredState({ x: 100, y: 80, width: 1000, height: 700, maximized: true }, [screen])).toEqual({
      x: 100,
      y: 80,
      width: 1000,
      height: 700,
      maximized: true
    })
  })

  it('verwirft eine Lage außerhalb aller Bildschirme und behält die Größe', () => {
    // Der zweite Bildschirm ist nicht mehr da.
    expect(restoredState({ x: 2200, y: 100, width: 900, height: 600, maximized: false }, [screen])).toEqual({
      width: 900,
      height: 600,
      maximized: false
    })
    // Nur ein Rand ragt herein: nicht greifbar.
    expect(restoredState({ x: 1900, y: 100, width: 900, height: 600 }, [screen])).toEqual({
      width: 900,
      height: 600,
      maximized: false
    })
    // Die Titelleiste liegt über dem Bildschirm.
    expect(restoredState({ x: 100, y: -500, width: 900, height: 600 }, [screen])).toEqual({
      width: 900,
      height: 600,
      maximized: false
    })
  })

  it('nimmt die Lage, wenn sie auf einem anderen Bildschirm greifbar liegt', () => {
    expect(restoredState({ x: 2000, y: 50, width: 900, height: 600 }, [screen, right])).toMatchObject({
      x: 2000,
      y: 50
    })
  })

  it('hält die Mindestgröße ein', () => {
    expect(restoredState({ x: 10, y: 10, width: 200, height: 100 }, [screen])).toMatchObject(MIN_SIZE)
  })

  it('nimmt für Unlesbares die Standardgröße', () => {
    for (const saved of [undefined, null, 'groß', { width: 'x', height: 3 }, { width: Number.NaN, height: 600 }]) {
      expect(restoredState(saved, [screen])).toEqual({ ...DEFAULT_SIZE, maximized: false })
    }
  })
})
