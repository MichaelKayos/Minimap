/**
 * Konformität des Ports `WindowCapture` (agenten-zugriff/09): dieselben Fälle für den Adapter mit Electron
 * (`window-capture.test.ts`) und den Ersatz (`window-capture.fake.test.ts`). Fenster und Gäste beschreibt
 * `FakeWindow`; jede Seite baut daraus ihre Welt.
 */
import { describe, expect, it } from 'vitest'
import type { WindowCapture } from '@src/main/ports/window-capture'
import { pngSize } from '@src/main/adapters/electron/guest-cdp'
import { solidBitmap, type FakeWindow } from '@tests/fakes/window-capture'

export function windowCaptureConformance(name: string, make: (windows: Record<number, FakeWindow>) => WindowCapture) {
  describe(`Port WindowCapture: ${name}`, () => {
    it('nimmt ein sichtbares Fenster in Gerätepixeln auf, mit Skalierung und Gästen in Reihenfolge', async () => {
      const guests = [
        { bounds: { x: 10, y: 20, width: 100, height: 50 }, bitmap: solidBitmap(200, 100) },
        { bounds: { x: 0, y: 0, width: 10, height: 10 }, bitmap: solidBitmap(20, 20) }
      ]
      const capture = make({ 1: { width: 3262, height: 1958, scale: 2, guests } })
      const shot = await capture.shoot(1)
      if ('reason' in shot) throw new Error(shot.reason)
      expect(shot.window).toMatchObject({ width: 3262, height: 1958 })
      expect(shot.window.data.length).toBe(3262 * 1958 * 4)
      expect(shot.scale).toBe(2)
      expect(shot.guests.map((guest) => guest.bounds)).toEqual(guests.map((guest) => guest.bounds))
      expect(shot.guests.map((guest) => guest.bitmap?.width)).toEqual([200, 20])
    })

    it('ein Gast, dessen Aufnahme scheitert, kommt ohne Bild; das Fenster bleibt', async () => {
      const guests = [{ bounds: { x: 0, y: 0, width: 10, height: 10 }, bitmap: undefined }]
      const shot = await make({ 1: { width: 100, height: 80, scale: 1, guests } }).shoot(1)
      expect(shot).toMatchObject({ window: { width: 100 }, guests: [{ bitmap: undefined }] })
    })

    it('verborgen oder minimiert window-hidden, unbekannt oder gescheitert capture-failed', async () => {
      const capture = make({
        1: { width: 10, height: 10, scale: 1, state: 'hidden' },
        2: { width: 10, height: 10, scale: 1, state: 'minimized' },
        3: { width: 10, height: 10, scale: 1, fails: true }
      })
      await expect(capture.shoot(1)).resolves.toEqual({ reason: 'window-hidden' })
      await expect(capture.shoot(2)).resolves.toEqual({ reason: 'window-hidden' })
      await expect(capture.shoot(3)).resolves.toEqual({ reason: 'capture-failed' })
      await expect(capture.shoot(9)).resolves.toEqual({ reason: 'capture-failed' })
    })

    it('kodiert als PNG in der verlangten Größe, die Maße stehen im Kopf', async () => {
      const capture = make({})
      const bitmap = solidBitmap(3262, 1958)
      const smaller = await capture.encodePng(bitmap, { width: 1568, height: 941 })
      if ('reason' in smaller) throw new Error(smaller.reason)
      expect([...smaller.png.subarray(0, 4)]).toEqual([0x89, 0x50, 0x4e, 0x47])
      expect(pngSize(smaller.png)).toEqual({ width: 1568, height: 941 })
      expect(smaller.size).toEqual({ width: 1568, height: 941 })
      const same = await capture.encodePng(solidBitmap(800, 600), { width: 800, height: 600 })
      expect(same).toMatchObject({ size: { width: 800, height: 600 } })
    })
  })
}
