/**
 * Port „Aufnahme des Fensters“ (agenten-zugriff/09, Spike 03): das rohe Bild eines App-Fensters und seiner sichtbaren
 * Studio-Gäste, und das Kodieren eines Bildes als PNG in gegebener Größe. Was zusammengesetzt, beschnitten und
 * verkleinert wird, entscheidet der Handler rein (`src/shared/agent-api/glance.ts`); hier bleibt nur Electron
 * (`src/main/adapters/electron/window-capture.ts`, Fake `tests/fakes/window-capture.ts`).
 *
 * Jede Aufnahme hat eine Frist; ein Fehler, eine Zeitüberschreitung oder ein leeres Bild ist `capture-failed`, nie
 * eine Ausnahme. Ein verborgenes (Tray) oder minimiertes Fenster ergibt `window-hidden` ohne Aufnahme: Im Tray hängt
 * `capturePage()` sonst (Spike 03). Nichts davon schreibt auf die Platte. Nur unter Windows gemessen.
 */
import type { Bitmap, GuestLayer, PixelSize } from '../../shared/agent-api/glance'
import type { Refused } from '../../shared/file-problem'

/** Die rohe Aufnahme eines Fensters: sein Bild in Gerätepixeln und je sichtbarem Gast dessen Lage und Bild. */
export interface WindowShot {
  window: Bitmap
  /** Pixel des Fensterbilds je DIP: damit liegt die Lage eines Gastes im Bild. */
  scale: number
  /** In der Reihenfolge der Views, der oberste zuletzt; ein Gast ohne Bild scheiterte bei der Aufnahme. */
  guests: GuestLayer[]
}

export type WindowCaptureReason = 'window-hidden' | 'capture-failed'

/** Ein kodiertes Bild mit seinen Maßen, aus dem Kopf des PNG gelesen. */
export interface EncodedImage {
  png: Uint8Array
  size: PixelSize
}

export interface WindowCapture {
  /** Nimmt das Fenster der Seite und seine sichtbaren Gäste auf, jedes mit Frist. */
  shoot(pageId: number): Promise<WindowShot | Refused<WindowCaptureReason>>
  /** Das Bild als PNG, verkleinert auf `size` (gleich oder kleiner als die Bitmap). */
  encodePng(bitmap: Bitmap, size: PixelSize): Promise<EncodedImage | Refused<'capture-failed'>>
}
