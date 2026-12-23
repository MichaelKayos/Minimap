/**
 * Der Blick (agenten-zugriff/09, Spike 03): ein Bild des Fensters für einen Agenten, wie der Mensch es sieht. Hier
 * steht, was ohne Electron entschieden wird: wie groß das Bild höchstens wird, wo ein Studio-Gast im Fensterbild
 * liegt, welcher Teil seiner Aufnahme gezeigt ist, und das Zusammensetzen der Bitmaps. Rein: kein Node, kein Electron.
 *
 * Gemessen ist das nur unter Windows 11 mit Electron 45.7.0 (Spike 03); macOS und Linux sind nicht geprüft, vor allem
 * nicht, ob die Bitmap dort dieselbe Pixelreihenfolge hat und ob `capturePage()` dort die Gäste schon enthält.
 */
import * as v from 'valibot'
import { imageInfoSchema } from './image'
import { viewSnapshotSchema } from './view'

/** Die längste Kante des Bildes in Pixeln (Spike 03, Grenze der Bildmodelle); größere werden verkleinert. */
export const GLANCE_LONG_EDGE = 1568

/** Teile, die im Bild fehlen können: bisher nur die Gäste des Studios (Q12). */
const GLANCE_PARTS = ['studio'] as const

/** Was `view.capture` antwortet: die Ansicht wie `view.show`, dazu Zeit, Format und Maße des Bildes. */
export const glanceSchema = v.strictObject({
  ...viewSnapshotSchema.entries,
  /** ISO-Zeit der Aufnahme. */
  capturedAt: v.pipe(v.string(), v.isoTimestamp()),
  image: imageInfoSchema,
  /** Was im Bild fehlt, weil seine Aufnahme scheiterte; ohne Feld ist das Bild vollständig. */
  partial: v.optional(v.pipe(v.array(v.picklist(GLANCE_PARTS)), v.minLength(1)))
})
export type Glance = v.InferOutput<typeof glanceSchema>

export interface PixelSize {
  width: number
  height: number
}

interface PixelRect extends PixelSize {
  x: number
  y: number
}

/** Die Maße nach der Verkleinerung: längste Kante höchstens `limit`, Seitenverhältnis bleibt, nie größer als vorher. */
export function fitLongEdge(size: PixelSize, limit = GLANCE_LONG_EDGE): PixelSize {
  const long = Math.max(size.width, size.height)
  if (long <= limit) return { width: size.width, height: size.height }
  const factor = limit / long
  return {
    width: Math.max(1, Math.min(limit, Math.round(size.width * factor))),
    height: Math.max(1, Math.min(limit, Math.round(size.height * factor)))
  }
}

/**
 * Eine Bitmap mit 4 Byte je Pixel, Zeile an Zeile ohne Lücke, in der Reihenfolge des Systems (unter Windows BGRA).
 * Das Zusammensetzen kopiert nur Pixel, darum genügt es, dass Fenster und Gast dieselbe Reihenfolge haben.
 */
export interface Bitmap extends PixelSize {
  data: Uint8Array
}

/** Passt die Länge zu den Maßen? Sonst (etwa mit Zeilenauffüllung) wird nicht kopiert. */
export const isWholeBitmap = (bitmap: Bitmap): boolean =>
  bitmap.width > 0 && bitmap.height > 0 && bitmap.data.length === bitmap.width * bitmap.height * 4

/** Ein Gast im Fenster: seine Lage in DIP (wie `View.getBounds`) und seine Aufnahme, oder keine, wenn sie scheiterte. */
export interface GuestLayer {
  bounds: PixelRect
  bitmap: Bitmap | undefined
}

/**
 * Wo die Aufnahme eines Gastes im Fensterbild liegt, und welcher Teil von ihr gezeigt ist; `undefined`, wenn nichts
 * von ihm im Fenster liegt.
 *
 * Ziel: die Lage × Skalierung (Pixel des Fensterbilds je DIP), auf das Fenster beschnitten. Quelle: oben links so viel
 * der Aufnahme, wie das Ziel groß ist. Das ist derselbe Ausschnitt wie `shownPart` des Studios
 * (`guest-geometry.ts`): Mit Emulation (`deviceScaleFactor: 0`) hat die Aufnahme Gerätepixel der Layoutgröße, die
 * Seite steht verkleinert oben links, und Gerätepixel je DIP sind die Skalierung des Fensters. Ohne Emulation ist die
 * Aufnahme so groß wie das Ziel. Ein Maßstab über 1 (Layout kleiner als die View) ist nicht gemessen: Dann deckt die
 * Aufnahme nur einen Teil des Ziels, und der Rest bleibt, wie das Fensterbild ihn zeigt.
 */
export function guestPlacement(
  bounds: PixelRect,
  scale: number,
  guest: PixelSize,
  window: PixelSize
): { source: PixelRect; at: { x: number; y: number } } | undefined {
  const left = Math.round(bounds.x * scale)
  const top = Math.round(bounds.y * scale)
  const x = Math.max(0, left)
  const y = Math.max(0, top)
  const right = Math.min(window.width, left + Math.round(bounds.width * scale), left + guest.width)
  const bottom = Math.min(window.height, top + Math.round(bounds.height * scale), top + guest.height)
  if (right <= x || bottom <= y) return undefined
  return { source: { x: x - left, y: y - top, width: right - x, height: bottom - y }, at: { x, y } }
}

/**
 * Setzt die Gäste in ihrer Reihenfolge über das Fensterbild, an ihrer Stelle und auf ihren gezeigten Teil
 * beschnitten. Schreibt in die Bitmap des Fensters (sie ist schon eine Kopie aus der Aufnahme; so entsteht keine
 * zweite in voller Größe). `missing`: Ein Gast fehlt, weil seine Aufnahme scheiterte oder nicht zu ihren Maßen passt.
 */
export function composeGuests(window: Bitmap, guests: readonly GuestLayer[], scale: number): { missing: boolean } {
  let missing = false
  for (const guest of guests) {
    if (!guest.bitmap || !isWholeBitmap(guest.bitmap)) {
      missing = true
      continue
    }
    const place = guestPlacement(guest.bounds, scale, guest.bitmap, window)
    if (place) copyRows(guest.bitmap, place.source, window, place.at)
  }
  return { missing }
}

function copyRows(from: Bitmap, source: PixelRect, to: Bitmap, at: { x: number; y: number }): void {
  const rowBytes = source.width * 4
  for (let row = 0; row < source.height; row += 1) {
    const start = ((source.y + row) * from.width + source.x) * 4
    to.data.set(from.data.subarray(start, start + rowBytes), ((at.y + row) * to.width + at.x) * 4)
  }
}
