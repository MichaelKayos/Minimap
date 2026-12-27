/**
 * Ersatz für den Port `WindowCapture` (agenten-zugriff/09): Fenster mit Bitmap, Skalierung, Gästen und Lage je
 * Seitennummer. `encodePng` gibt ein Bild mit echtem PNG-Kopf (Signatur und IHDR mit den Maßen), damit Tests die Maße
 * aus dem Kopf lesen wie beim Adapter. Besteht dieselbe Konformitätssuite wie der Adapter.
 */
import type { Bitmap, GuestLayer, PixelSize } from '@src/shared/agent-api/glance'
import type { WindowCapture, WindowShot } from '@src/main/ports/window-capture'

/** Eine Bitmap in einer Farbe (4 Byte je Pixel). */
export function solidBitmap(width: number, height: number, color: readonly number[] = [1, 2, 3, 255]): Bitmap {
  const pixels = new Uint32Array(width * height)
  pixels.fill(new Uint32Array(new Uint8Array(color.slice(0, 4)).buffer)[0] ?? 0)
  return { width, height, data: new Uint8Array(pixels.buffer) }
}

/** Ein PNG nur aus Signatur und IHDR mit den Maßen; dazu `filler` Byte, um große Bilder nachzustellen. */
export function fakePng(size: PixelSize, filler = 0): Uint8Array {
  const png = new Uint8Array(33 + filler)
  png.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 13, 0x49, 0x48, 0x44, 0x52])
  const view = new DataView(png.buffer)
  view.setUint32(16, size.width)
  view.setUint32(20, size.height)
  return png
}

export interface FakeWindow {
  width: number
  height: number
  scale: number
  state?: 'shown' | 'hidden' | 'minimized'
  guests?: GuestLayer[]
  /** Die Aufnahme des Fensters scheitert. */
  fails?: boolean
}

export function fakeWindowCapture(windows: Record<number, FakeWindow> = {}) {
  const shots: number[] = []
  const encoded: { bitmap: Bitmap; size: PixelSize }[] = []
  /** Zusätzliche Byte je PNG, für Antworten über der Obergrenze. */
  let filler = 0
  const capture: WindowCapture = {
    async shoot(pageId) {
      shots.push(pageId)
      const window = windows[pageId]
      if (!window || window.fails) return { reason: 'capture-failed' }
      if (window.state === 'hidden' || window.state === 'minimized') return { reason: 'window-hidden' }
      const shot: WindowShot = {
        window: solidBitmap(window.width, window.height),
        scale: window.scale,
        guests: window.guests ?? []
      }
      return shot
    },
    async encodePng(bitmap, size) {
      encoded.push({ bitmap, size })
      if (size.width <= 0 || size.height <= 0 || size.width > bitmap.width || size.height > bitmap.height) {
        return { reason: 'capture-failed' }
      }
      return { png: fakePng(size, filler), size: { ...size } }
    }
  }
  return {
    capture,
    windows,
    shots,
    encoded,
    growPng(bytes: number) {
      filler = bytes
    }
  }
}
