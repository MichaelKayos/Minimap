import { describe, expect, it } from 'vitest'
import { DEFAULT_WIDTH, drawerWidth, maxWidthFor, shownWidth, stepWidth } from '@src/renderer/src/frame/sidebar-width'

describe('Breite der Seitenleiste (session-baum-seitenleiste/42)', () => {
  it('erlaubt höchstens die Hälfte des Fensters, bis 480, nie unter 200', () => {
    expect(maxWidthFor(1600)).toBe(480)
    expect(maxWidthFor(800)).toBe(400)
    expect(maxWidthFor(801)).toBe(400)
    expect(maxWidthFor(300)).toBe(200)
  })

  it('kürzt nur die Anzeige', () => {
    expect(shownWidth(400, 600)).toBe(300)
    expect(shownWidth(400, 1600)).toBe(400)
    expect(shownWidth(100, 1600)).toBe(200)
  })

  it('geht mit den Pfeiltasten in 16er-Schritten, mit Umschalt in 64er', () => {
    expect(stepWidth(252, 'ArrowRight', false, 1600)).toBe(268)
    expect(stepWidth(252, 'ArrowLeft', false, 1600)).toBe(236)
    expect(stepWidth(252, 'ArrowRight', true, 1600)).toBe(316)
    expect(stepWidth(252, 'ArrowLeft', true, 1600)).toBe(200)
  })

  it('bleibt in den Grenzen', () => {
    expect(stepWidth(470, 'ArrowRight', true, 1600)).toBe(480)
    expect(stepWidth(380, 'ArrowRight', false, 800)).toBe(396)
    expect(stepWidth(396, 'ArrowRight', false, 800)).toBe(400)
  })

  it('verbreitert die rechte Leiste mit Pfeil links bis zu ihrer Grenze', () => {
    const right = { side: 'right', max: 320 } as const
    expect(stepWidth(300, 'ArrowLeft', true, 900, right)).toBe(320)
    expect(stepWidth(300, 'ArrowRight', false, 900, right)).toBe(284)
    expect(stepWidth(300, 'End', false, 900, right)).toBe(320)
  })

  it('Home, End und Enter springen an den Anfang, ans Ende und zur Voreinstellung', () => {
    expect(stepWidth(300, 'Home', false, 1600)).toBe(200)
    expect(stepWidth(300, 'End', false, 1600)).toBe(480)
    expect(stepWidth(300, 'End', false, 700)).toBe(350)
    expect(stepWidth(300, 'Enter', false, 1600)).toBe(DEFAULT_WIDTH)
  })

  it('lässt andere Tasten in Ruhe', () => {
    expect(stepWidth(300, 'a', false, 1600)).toBeUndefined()
    expect(stepWidth(300, 'ArrowUp', false, 1600)).toBeUndefined()
  })

  it('lässt der Schublade rechts vom Ribbon Rand zum Fenster (app-rahmen/68)', () => {
    expect(drawerWidth(400, 1000)).toBe(400)
    // 420 px Fenster: 44 px Ribbon links, 24 px Rand rechts.
    expect(drawerWidth(400, 420)).toBe(352)
  })
})
