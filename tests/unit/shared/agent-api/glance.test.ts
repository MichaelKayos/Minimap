/**
 * Der Blick ohne Electron (agenten-zugriff/09, Spike 03): längste Kante höchstens 1568 px, Lage und gezeigter Teil
 * eines Studio-Gastes im Fensterbild (der Vergleich mit `shownPart` steht in `guest-geometry.test.ts`), Zusammensetzen der Bitmaps und das Schema der Antwort.
 */
import * as v from 'valibot'
import { describe, expect, it } from 'vitest'
import {
  composeGuests,
  fitLongEdge,
  GLANCE_LONG_EDGE,
  glanceSchema,
  guestPlacement,
  isWholeBitmap
} from '@src/shared/agent-api/glance'
import { solidBitmap } from '@tests/fakes/window-capture'

const pixel = (bitmap: { width: number; data: Uint8Array }, x: number, y: number) => [
  ...bitmap.data.subarray((y * bitmap.width + x) * 4, (y * bitmap.width + x) * 4 + 4)
]

describe('fitLongEdge', () => {
  it.each([
    ['200 % (Spike 03)', { width: 3262, height: 1958 }, { width: 1568, height: 941 }],
    ['100 %', { width: 1632, height: 877 }, { width: 1568, height: 843 }],
    ['hochkant', { width: 1200, height: 2400 }, { width: 784, height: 1568 }],
    ['sehr breit', { width: 10000, height: 10 }, { width: 1568, height: 2 }],
    ['schon klein genug', { width: 1568, height: 900 }, { width: 1568, height: 900 }],
    ['klein, nie vergrößert', { width: 800, height: 600 }, { width: 800, height: 600 }]
  ])('%s', (_case, size, fitted) => {
    expect(fitLongEdge(size)).toEqual(fitted)
    expect(Math.max(fitted.width, fitted.height)).toBeLessThanOrEqual(GLANCE_LONG_EDGE)
  })
})

describe('guestPlacement', () => {
  const window = { width: 4000, height: 3000 }
  it.each([1, 1.5, 2])('Lage × Skalierung %s, ganzes Bild des Gastes ohne Emulation', (scale) => {
    const bounds = { x: 100, y: 40, width: 400, height: 300 }
    const guest = { width: Math.round(400 * scale), height: Math.round(300 * scale) }
    expect(guestPlacement(bounds, scale, guest, window)).toEqual({
      source: { x: 0, y: 0, ...guest },
      at: { x: Math.round(100 * scale), y: Math.round(40 * scale) }
    })
  })

  it('beschneidet an den Rändern des Fensters, außerhalb nichts', () => {
    const small = { width: 300, height: 200 }
    expect(guestPlacement({ x: -10, y: 150, width: 100, height: 100 }, 1, { width: 100, height: 100 }, small)).toEqual({
      source: { x: 10, y: 0, width: 90, height: 50 },
      at: { x: 0, y: 150 }
    })
    expect(guestPlacement({ x: 400, y: 0, width: 50, height: 50 }, 1, { width: 50, height: 50 }, small)).toBeUndefined()
    expect(guestPlacement({ x: 0, y: 0, width: 0, height: 50 }, 1, { width: 50, height: 50 }, small)).toBeUndefined()
  })
})

describe('composeGuests', () => {
  it('setzt die Gäste in Reihenfolge an ihre Stelle, der spätere oben', () => {
    const window = solidBitmap(40, 20, [9, 9, 9, 255])
    const first = { bounds: { x: 5, y: 2, width: 10, height: 5 }, bitmap: solidBitmap(20, 10, [1, 0, 0, 255]) }
    const second = { bounds: { x: 10, y: 4, width: 5, height: 5 }, bitmap: solidBitmap(10, 10, [2, 0, 0, 255]) }
    expect(composeGuests(window, [first, second], 2)).toEqual({ missing: false })
    expect(pixel(window, 9, 3)).toEqual([9, 9, 9, 255])
    expect(pixel(window, 10, 4)).toEqual([1, 0, 0, 255])
    expect(pixel(window, 29, 13)).toEqual([2, 0, 0, 255])
    expect(pixel(window, 30, 4)).toEqual([9, 9, 9, 255])
  })

  it('ein Gast ohne Bild oder mit unpassender Bitmap fehlt, das Fensterbild bleibt dort', () => {
    const window = solidBitmap(10, 10, [9, 9, 9, 255])
    const broken = { width: 4, height: 4, data: new Uint8Array(10) }
    expect(isWholeBitmap(broken)).toBe(false)
    const guests = [
      { bounds: { x: 0, y: 0, width: 4, height: 4 }, bitmap: undefined },
      { bounds: { x: 0, y: 0, width: 4, height: 4 }, bitmap: broken }
    ]
    expect(composeGuests(window, guests, 1)).toEqual({ missing: true })
    expect(pixel(window, 1, 1)).toEqual([9, 9, 9, 255])
    expect(composeGuests(window, [], 1)).toEqual({ missing: false })
  })
})

describe('glanceSchema', () => {
  const glance = {
    window: { kind: 'window', windowId: 'w1' },
    environment: '/u',
    visibility: 'shown',
    observedAt: '2026-12-20T10:12:03.000Z',
    subject: { kind: 'page', page: 'archive' },
    text: 'Was ich gerade sehe',
    capturedAt: '2026-12-20T10:12:04.000Z',
    image: { mimeType: 'image/png', width: 1568, height: 941 }
  }

  it('nimmt Ansicht, Zeit, Maße und partial an, aber keine Bytes im Wert', () => {
    expect(v.safeParse(glanceSchema, glance).success).toBe(true)
    expect(v.safeParse(glanceSchema, { ...glance, partial: ['studio'] }).success).toBe(true)
    expect(v.safeParse(glanceSchema, { ...glance, partial: [] }).success).toBe(false)
    expect(v.safeParse(glanceSchema, { ...glance, image: { ...glance.image, data: 'iVBOR' } }).success).toBe(false)
    expect(v.safeParse(glanceSchema, { ...glance, data: 'iVBOR' }).success).toBe(false)
  })
})
