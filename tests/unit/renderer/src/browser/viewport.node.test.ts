import { describe, expect, it } from 'vitest'
import { frameOf, presetOf, readCustomViewport, sameViewport, scalePercent } from '@src/renderer/src/browser/viewport'
import { DEFAULT_VIEWPORT, viewportSize } from '@src/shared/browser'

describe('Viewport: Rahmen der Seite in der Fläche (design-studio/12)', () => {
  it('„An Fläche anpassen“ füllt die Fläche in ganzen CSS-Pixeln, ohne feste Layoutgröße und Maßstab 1', () => {
    expect(frameOf({ preset: 'fit' }, { width: 812.6, height: 540.4 })).toEqual({ width: 812, height: 540, scale: 1 })
  })

  it('ein Preset, das passt, zeigt die Seite in voller Größe mit Maßstab 1', () => {
    expect(frameOf({ preset: 'mobile' }, { width: 1000, height: 900 })).toEqual({
      layout: { width: 390, height: 844 },
      width: 390,
      height: 844,
      scale: 1
    })
  })

  it('ein Preset breiter als die Fläche wird verkleinert; die Layoutgröße bleibt die des Presets', () => {
    const frame = frameOf({ preset: 'desktop' }, { width: 864, height: 800 })
    expect(frame).toEqual({ layout: { width: 1440, height: 900 }, width: 864, height: 540, scale: 0.6 })
  })

  it('ein Preset höher als die Fläche wird ganz gezeigt: Die View lässt sich nicht in der Fläche rollen', () => {
    const frame = frameOf({ preset: 'tablet' }, { width: 1000, height: 512 })
    expect(frame.scale).toBe(0.5)
    expect(frame).toMatchObject({ layout: { width: 768, height: 1024 }, width: 384, height: 512 })
  })

  it('eine eigene Größe gilt wie ein Preset', () => {
    expect(frameOf({ preset: 'custom', width: 1920, height: 1080 }, { width: 960, height: 1000 })).toMatchObject({
      layout: { width: 1920, height: 1080 },
      scale: 0.5
    })
  })

  it('ohne Fläche ist der Rahmen leer (die Gastfläche meldet dann verborgen)', () => {
    expect(frameOf({ preset: 'desktop' }, { width: 0, height: 400 })).toMatchObject({ width: 0, scale: 0 })
    expect(frameOf({ preset: 'fit' }, { width: -3, height: 400 })).toMatchObject({ width: 0 })
  })

  it('nennt den Maßstab als ganze Prozent, abgerundet: Verkleinert heißt nie „100 %“', () => {
    expect(scalePercent(0.6)).toBe(60)
    expect(scalePercent(0.996)).toBe(99)
    expect(scalePercent(0.29)).toBe(29)
    expect(scalePercent(1)).toBe(100)
  })

  it('neue Tabs starten mit „An Fläche anpassen“; die Presets haben die Maße aus Konzept und Clickdummy', () => {
    expect(DEFAULT_VIEWPORT).toEqual({ preset: 'fit' })
    expect(viewportSize({ preset: 'desktop' })).toEqual({ width: 1440, height: 900 })
    expect(viewportSize({ preset: 'tablet' })).toEqual({ width: 768, height: 1024 })
    expect(viewportSize({ preset: 'mobile' })).toEqual({ width: 390, height: 844 })
    expect(viewportSize({ preset: 'fit' })).toBeUndefined()
  })
})

describe('Viewport: eigene Größe (design-studio/12)', () => {
  it('nimmt ganze Zahlen in 320–1920 × 320–1440', () => {
    expect(readCustomViewport('1024', ' 768 ')).toEqual({ preset: 'custom', width: 1024, height: 768 })
    expect(readCustomViewport('320', '320')).toEqual({ preset: 'custom', width: 320, height: 320 })
    expect(readCustomViewport('1920', '1440')).toEqual({ preset: 'custom', width: 1920, height: 1440 })
  })

  it('weist alles andere ab', () => {
    for (const [width, height] of [
      ['319', '800'],
      ['1921', '800'],
      ['800', '1441'],
      ['800', '319'],
      ['80.5', '800'],
      ['', '800'],
      ['1e3', '800'],
      ['abc', '800']
    ] as const)
      expect(readCustomViewport(width, height), `${width} × ${height}`).toBe('out-of-range')
  })
})

describe('Viewport einer Rückmeldung als Wort (Clickdummy C10)', () => {
  it('nennt das Preset nur bei genau passender Größe', () => {
    expect(presetOf({ width: 1440, height: 900 })).toBe('desktop')
    expect(presetOf({ width: 390, height: 844 })).toBe('mobile')
    expect(presetOf({ width: 768, height: 1024 })).toBe('tablet')
    expect(presetOf({ width: 1440, height: 901 })).toBeUndefined()
  })
})

it('vergleicht individuelle Ansichtsgrößen nach Breite und Höhe', () => {
  const size = { preset: 'custom', width: 1030, height: 768 } as const
  expect(sameViewport(size, { ...size })).toBe(true)
  expect(sameViewport(size, { ...size, width: 1024 })).toBe(false)
  expect(sameViewport(size, { ...size, height: 800 })).toBe(false)
  expect(sameViewport(size, { preset: 'desktop' })).toBe(false)
})
