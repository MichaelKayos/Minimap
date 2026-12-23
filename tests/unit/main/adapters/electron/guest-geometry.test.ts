import { describe, expect, it } from 'vitest'
import {
  clippedPlacement,
  coverBounds,
  isNewerGeometry,
  placementOf,
  shownPart
} from '@src/main/adapters/electron/guest-geometry'
import { guestPlacement } from '@src/shared/agent-api/glance'

describe('Lage eines Gastes (Spike 03)', () => {
  it('rechnet das Rechteck mit dem Zoom der App-Seite', () => {
    expect(coverBounds({ x: 250, y: 40, width: 1000, height: 600 }, 1)).toEqual({
      x: 250,
      y: 40,
      width: 1000,
      height: 600
    })
    expect(coverBounds({ x: 100, y: 40, width: 400, height: 300 }, 1.5)).toEqual({
      x: 150,
      y: 60,
      width: 600,
      height: 450
    })
  })

  it('rundet die Kanten nach außen: links und oben ab, rechts und unten auf', () => {
    // Zoom 1,25: 250,5 × 1,25 = 313,125 → 313; (250,5 + 999,3) × 1,25 = 1562,25 → 1563.
    expect(coverBounds({ x: 250.5, y: 40.3, width: 999.3, height: 600.2 }, 1.25)).toEqual({
      x: 313,
      y: 50,
      width: 1250,
      height: 751
    })
    // Zoom 0,8: 313,3 × 0,8 = 250,64 → 250; (313,3 + 1000) × 0,8 = 1050,64 → 1051.
    expect(coverBounds({ x: 313.3, y: 50, width: 1000, height: 500 }, 0.8)).toEqual({
      x: 250,
      y: 40,
      width: 801,
      height: 400
    })
  })

  it('macht aus Rechenrauschen keinen Pixel mehr', () => {
    // 0,8 × 125 ist in Gleitkomma 100,00000000000001.
    expect(coverBounds({ x: 0, y: 0, width: 125, height: 125 }, 0.8)).toEqual({ x: 0, y: 0, width: 100, height: 100 })
  })

  it('verwirft gleiche und ältere Generationen', () => {
    const shown = { generation: 3, rect: { x: 0, y: 0, width: 10, height: 10 } }
    expect(isNewerGeometry(undefined, shown)).toBe(true)
    expect(isNewerGeometry(shown, { generation: 4, shown: false })).toBe(true)
    expect(isNewerGeometry(shown, { generation: 3, shown: false })).toBe(false)
    expect(isNewerGeometry(shown, { generation: 2, shown: false })).toBe(false)
  })
})

describe('Lage eines Gastes mit Viewport (design-studio/12)', () => {
  const desktop = { width: 1440, height: 900 }

  it('ohne Layoutgröße (An Fläche anpassen): nach außen gerundet, keine Emulation', () => {
    expect(placementOf({ x: 250.5, y: 40.3, width: 999.3, height: 600.2 }, 1.25)).toEqual({
      bounds: { x: 313, y: 50, width: 1250, height: 751 }
    })
  })

  it('Maßstab 1 bei Zoom 1: View in DIP gleich Layoutbreite, auch bei halben Pixeln der Lage', () => {
    const placed = placementOf({ x: 100.5, y: 40.5, width: 390, height: 844 }, 1, { width: 390, height: 844 })
    expect(placed.bounds).toEqual({ x: 101, y: 41, width: 390, height: 844 })
    expect(placed.metrics).toEqual({ width: 390, height: 844, deviceScaleFactor: 0, mobile: false, scale: 1 })
  })

  it('verkleinert: die Seite sieht die Preset-Größe, das Bild füllt die View', () => {
    const placed = placementOf({ x: 20, y: 20, width: 864, height: 540 }, 1, desktop)
    expect(placed.bounds).toEqual({ x: 20, y: 20, width: 864, height: 540 })
    expect(placed.metrics).toMatchObject({ width: 1440, height: 900, scale: 0.6 })
  })

  it('rechnet den Zoom der App in den Maßstab: Bei Zoom 1,25 erscheint ein passendes Preset 1,25-fach', () => {
    const placed = placementOf({ x: 40, y: 60, width: 390, height: 844 }, 1.25, { width: 390, height: 844 })
    expect(placed.bounds).toEqual({ x: 50, y: 75, width: 488, height: 1055 })
    expect(placed.metrics?.scale).toBeCloseTo(488 / 390, 9)
  })

  it('wählt bei gerundeten Kanten den größeren Maßstab: Das Bild deckt die View ganz', () => {
    const { bounds, metrics } = placementOf({ x: 0, y: 0, width: 700.4, height: 437.9 }, 1, desktop)
    expect(bounds).toEqual({ x: 0, y: 0, width: 700, height: 438 })
    expect(metrics!.scale).toBe(438 / 900)
    expect(desktop.width * metrics!.scale).toBeGreaterThanOrEqual(bounds.width)
    expect(desktop.height * metrics!.scale).toBeGreaterThanOrEqual(bounds.height)
  })
})

describe('Blick und Studio (agenten-zugriff/09)', () => {
  it('mit Emulation unter Maßstab 1 derselbe Ausschnitt wie shownPart des Studios', () => {
    // Spike design-studio: 1440 × 900 mit Maßstab 0,4 bei Skalierung 2 → Bild 2880 × 1800, Inhalt 1152 × 720.
    const view = { width: 576, height: 360 }
    const image = { width: 2880, height: 1800 }
    const metrics = { width: 1440, height: 900, deviceScaleFactor: 0 as const, mobile: false as const, scale: 0.4 }
    const place = guestPlacement({ x: 10, y: 20, ...view }, 2, image, { width: 4000, height: 3000 })
    expect(place?.source).toEqual(shownPart(image, metrics, view))
    expect(place?.at).toEqual({ x: 20, y: 40 })
  })
})

describe('Ausschnitt eines Gastes (agent-driven-interactions/review)', () => {
  it('deckt ohne Ausschnitt die View genau', () => {
    expect(clippedPlacement({ x: 10, y: 20, width: 100, height: 50 }, 1)).toEqual({
      frame: { x: 10, y: 20, width: 100, height: 50 },
      inner: { x: 0, y: 0, width: 100, height: 50 }
    })
  })

  it('schneidet oben und unten ab, die View behält Größe und rückt nur relativ zum Container', () => {
    const placed = clippedPlacement({ x: 10, y: 20, width: 100, height: 200 }, 2, undefined, {
      x: 10,
      y: 50,
      width: 100,
      height: 100
    })
    expect(placed.frame).toEqual({ x: 20, y: 100, width: 200, height: 200 })
    expect(placed.inner).toEqual({ x: 0, y: -60, width: 200, height: 400 })
  })

  it('ist leer, wenn der Ausschnitt neben der Fläche liegt, und behält die Emulation einer Layoutgröße', () => {
    const placed = clippedPlacement(
      { x: 0, y: 0, width: 390, height: 844 },
      1,
      { width: 390, height: 844 },
      { x: 0, y: 900, width: 390, height: 10 }
    )
    expect(placed.frame.height).toBe(0)
    expect(placed.metrics?.scale).toBe(1)
  })
})
