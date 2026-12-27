import { describe, expect, it } from 'vitest'
import {
  QUICK_BAR_GAP,
  quickBarPlace,
  revealDelta,
  selectionRect,
  uncoveredWidth
} from '@src/renderer/src/canvas/board-overlay'

const area = { width: 1000, height: 600 }
const reserve = { left: 60, top: 50 }
const bar = { width: 200, height: 36 }

describe('Rechteck der Auswahl auf der Fläche', () => {
  it('vereinigt die Knoten und rechnet Verschiebung und Zoom ein', () => {
    const boxes = [
      { x: 0, y: 0, width: 100, height: 50 },
      { x: 200, y: 100, width: 100, height: 50 }
    ]
    expect(selectionRect(boxes, { x: 10, y: 20, zoom: 2 })).toEqual({ left: 10, top: 20, width: 600, height: 300 })
  })

  it('ohne Knoten keines', () => {
    expect(selectionRect([], { x: 0, y: 0, zoom: 1 })).toBeUndefined()
  })
})

describe('Schnellaktionen über der Auswahl', () => {
  it('stehen mittig über der Auswahl', () => {
    const target = { left: 400, top: 300, width: 100, height: 50 }
    expect(quickBarPlace(target, bar, area, reserve)).toEqual({ x: 350, y: 300 - 36 - QUICK_BAR_GAP })
  })

  it('weichen unter die Auswahl aus, wenn oben kein Platz ist', () => {
    const target = { left: 400, top: 60, width: 100, height: 50 }
    expect(quickBarPlace(target, bar, area, reserve)).toEqual({ x: 350, y: 110 + QUICK_BAR_GAP })
  })

  it('bleiben neben der Werkzeugleiste und im Fenster', () => {
    expect(quickBarPlace({ left: 0, top: 300, width: 20, height: 20 }, bar, area, reserve)?.x).toBe(60)
    expect(quickBarPlace({ left: 990, top: 300, width: 20, height: 20 }, bar, area, reserve)?.x).toBe(1000 - 200 - 8)
  })

  it('stehen oben, wenn die Auswahl die ganze Höhe füllt', () => {
    expect(quickBarPlace({ left: 400, top: 20, width: 100, height: 580 }, bar, area, reserve)?.y).toBe(reserve.top)
  })

  it('fehlen, solange die Auswahl ganz außerhalb liegt', () => {
    expect(quickBarPlace({ left: -300, top: 100, width: 100, height: 50 }, bar, area, reserve)).toBeUndefined()
    expect(quickBarPlace({ left: 100, top: 700, width: 100, height: 50 }, bar, area, reserve)).toBeUndefined()
  })
})

describe('Die gewählte Karte bleibt sichtbar', () => {
  it('nichts zu tun, solange sie im Ausschnitt liegt', () => {
    expect(revealDelta({ left: 100, top: 100, width: 100, height: 50 }, area, 24)).toEqual({ dx: 0, dy: 0 })
  })

  it('schiebt sie nach links herein, wenn die Fläche schmaler wird', () => {
    expect(revealDelta({ left: 900, top: 100, width: 200, height: 50 }, area, 24)).toEqual({ dx: -124, dy: 0 })
  })

  it('schiebt sie von oben und links herein', () => {
    expect(revealDelta({ left: -50, top: -10, width: 100, height: 50 }, area, 24)).toEqual({ dx: 74, dy: 34 })
  })

  it('zieht ab, was der Inspektor rechts von der Fläche verdeckt; daneben verdeckt er nichts', () => {
    const surface = { left: 100, right: 700 }
    expect(uncoveredWidth(surface, { left: 408 })).toBe(308)
    expect(uncoveredWidth(surface, { left: 700 })).toBe(600)
    expect(uncoveredWidth(surface, undefined)).toBe(600)
    expect(uncoveredWidth(surface, { left: 50 })).toBe(0)
  })

  it('eine zu große Karte beginnt am Rand', () => {
    expect(revealDelta({ left: 300, top: 100, width: 2000, height: 50 }, area, 24)).toEqual({ dx: -276, dy: 0 })
  })
})
