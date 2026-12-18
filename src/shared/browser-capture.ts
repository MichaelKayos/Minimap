/**
 * Aufnahmen des Studios (design-studio/14, S6, S7): Grenzen und was eine
 * Aufnahme mitträgt. Aufnahmen liegen nur lokal in den App-Daten, nie unter
 * `.minimap/`; ihre ID steht in keiner eingecheckten Datei (S5, N14).
 */
import * as v from 'valibot'
import { browserReasonSchema, type BrowserReason, type ViewportSize } from './browser'
import { pageRectSchema, type PageRect } from './browser-marking'
import type { Refused } from './file-problem'

/** Höchstens so groß ist eine Aufnahme (Konzept, Persistenz). */
export const MAX_CAPTURE_BYTES = 2 * 1024 * 1024
/** Höchstens so viel belegen die Aufnahmen einer Umgebung (Startbudget des Konzepts). */
export const MAX_ENVIRONMENT_CAPTURE_BYTES = 100 * 1024 * 1024

/**
 * Warum eine Aufnahme nicht gespeichert wurde:
 * - `too-large`: das Bild ist größer als `MAX_CAPTURE_BYTES`.
 * - `over-budget`: die Umgebung hätte danach mehr als `MAX_ENVIRONMENT_CAPTURE_BYTES`.
 * - `unavailable`: die Ablage in den App-Daten ging nicht (Ordner, Schreiben).
 * Ältere Aufnahmen werden dafür nie still gelöscht: Sie können zu Rückmeldungen gehören.
 */
const CAPTURE_REASONS = ['too-large', 'over-budget', 'unavailable'] as const
type CaptureReason = (typeof CAPTURE_REASONS)[number]

/** Ob eine Aufnahme mit `bytes` neben `used` belegten Bytes gespeichert werden darf. */
export function captureRefusal(bytes: number, used: number): CaptureReason | undefined {
  if (bytes > MAX_CAPTURE_BYTES) return 'too-large'
  if (used + bytes > MAX_ENVIRONMENT_CAPTURE_BYTES) return 'over-budget'
  return undefined
}

/**
 * Eine gespeicherte Aufnahme: Ausschnitt in CSS-Pixeln des Viewports, Bild in
 * Gerätepixeln (`size`), `scale` Bildpixel je CSS-Pixel, dazu Dokumentgeneration
 * und Viewport der Seite.
 */
export interface CaptureInfo {
  captureId: string
  documentEpoch: number
  viewport: ViewportSize
  rect: PageRect
  size: ViewportSize
  scale: number
  bytes: number
}

const count = v.pipe(v.number(), v.minValue(0), v.maxValue(1_000_000_000))
export const captureInfoSchema = v.object({
  captureId: v.pipe(v.string(), v.regex(/^cp-[0-9a-hjkmnp-tv-z]{18}$/)),
  documentEpoch: v.pipe(v.number(), v.integer(), v.minValue(0)),
  viewport: v.object({ width: count, height: count }),
  rect: pageRectSchema,
  size: v.object({ width: count, height: count }),
  scale: v.pipe(v.number(), v.minValue(0), v.maxValue(100)),
  bytes: count
})

export const captureResultSchema = v.union([
  captureInfoSchema,
  v.object({ reason: v.union([browserReasonSchema, v.picklist(CAPTURE_REASONS)]) })
])

export type CaptureResult = CaptureInfo | Refused<BrowserReason | CaptureReason>
