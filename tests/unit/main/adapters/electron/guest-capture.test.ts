import { describe, expect, it } from 'vitest'
import { cropRect } from '@src/main/adapters/electron/guest-capture'

describe('Ausschnitt aus dem Bild des Einfrierens (design-studio/14)', () => {
  it('rechnet CSS-Pixel des Viewports in Pixel des Bildes um, auch bei Skalierung 1,5', () => {
    expect(
      cropRect({ width: 2400, height: 1500 }, { width: 1200, height: 750 }, { x: 10, y: 20, width: 100, height: 50 })
    ).toEqual({
      x: 20,
      y: 40,
      width: 200,
      height: 100
    })
    expect(
      cropRect({ width: 1800, height: 1125 }, { width: 1200, height: 750 }, { x: 10, y: 20, width: 100, height: 50 })
    ).toEqual({
      x: 15,
      y: 30,
      width: 150,
      height: 75
    })
  })

  it('beschneidet am Bildrand; ohne Fläche oder Viewport gibt es keinen Ausschnitt', () => {
    expect(
      cropRect({ width: 200, height: 100 }, { width: 200, height: 100 }, { x: 150, y: 50, width: 100, height: 100 })
    ).toEqual({
      x: 150,
      y: 50,
      width: 50,
      height: 50
    })
    expect(
      cropRect({ width: 200, height: 100 }, { width: 0, height: 0 }, { x: 0, y: 0, width: 10, height: 10 })
    ).toBeUndefined()
    expect(
      cropRect({ width: 200, height: 100 }, { width: 200, height: 100 }, { x: 300, y: 0, width: 10, height: 10 })
    ).toBeUndefined()
  })
})
