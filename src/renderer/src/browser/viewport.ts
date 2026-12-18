/**
 * Viewports des Studios (design-studio/12): wie groß der Rahmen der Seite in der
 * Fläche ist, welche Layoutgröße die Seite sieht und mit welchem Maßstab sie
 * verkleinert erscheint. Die Seite selbst bekommt die Layoutgröße über CDP
 * (`Emulation.setDeviceMetricsOverride`, Adapter `browser-guest.ts`).
 */
import {
  CUSTOM_VIEWPORT_LIMITS,
  VIEWPORT_SIZES,
  viewportSize,
  type Viewport,
  type ViewportSize
} from '../../../shared/browser'

/**
 * Der Rahmen der Seite in CSS-Pixeln der App. `layout` fehlt bei „An Fläche
 * anpassen“: Dann ist die Layoutgröße die der View. `scale` ist Rahmen durch
 * Layout; die Markierungen der Tickets 13 und 14 rechnen damit zwischen Rahmen
 * und Seite um.
 */
export interface GuestFrame {
  layout?: ViewportSize
  width: number
  height: number
  scale: number
}

/**
 * Der Rahmen eines Viewports in einer Fläche. Ein Preset, das nicht passt, wird
 * verkleinert, bis es in Breite und Höhe passt: Anders als im Clickdummy rollt die
 * Fläche nicht, denn eine native View lässt sich nicht vom `overflow` der App
 * beschneiden.
 */
export function frameOf(viewport: Viewport, area: ViewportSize): GuestFrame {
  const room = { width: Math.max(0, area.width), height: Math.max(0, area.height) }
  const layout = viewportSize(viewport)
  if (!layout) return { width: Math.floor(room.width), height: Math.floor(room.height), scale: 1 }
  const scale = Math.min(1, room.width / layout.width, room.height / layout.height)
  return { layout, width: layout.width * scale, height: layout.height * scale, scale }
}

/** Der Maßstab in ganzen Prozent, abgerundet: Verkleinert heißt nie „100 %“. */
/** Das Preset, dessen Größe genau passt (Desktop, Tablet, Mobil), sonst `undefined`: für „Desktop · 1440 × 900“ wie im Clickdummy. */
export function presetOf(size: ViewportSize): keyof typeof VIEWPORT_SIZES | undefined {
  const presets = Object.keys(VIEWPORT_SIZES) as (keyof typeof VIEWPORT_SIZES)[]
  return presets.find(
    (preset) => VIEWPORT_SIZES[preset].width === size.width && VIEWPORT_SIZES[preset].height === size.height
  )
}

export const scalePercent = (scale: number): number => Math.floor(scale * 100 + 1e-9)

const wholeNumber = (text: string): number | undefined => {
  const trimmed = text.trim()
  return /^\d{1,5}$/u.test(trimmed) ? Number(trimmed) : undefined
}

/** Die eigene Größe aus den Feldern des Dialogs; ganze CSS-Pixel in 320–1920 × 320–1440. */
export function readCustomViewport(width: string, height: string): Viewport | 'out-of-range' {
  const w = wholeNumber(width)
  const h = wholeNumber(height)
  const { width: wl, height: hl } = CUSTOM_VIEWPORT_LIMITS
  if (w === undefined || h === undefined || w < wl.min || w > wl.max || h < hl.min || h > hl.max) return 'out-of-range'
  return { preset: 'custom', width: w, height: h }
}

/** Auch bei gleicher Quelle kann der Entwurf in einer anderen Größe entstanden sein. */
export function sameViewport(a: Viewport, b: Viewport): boolean {
  if (a.preset === 'custom') return b.preset === 'custom' && a.width === b.width && a.height === b.height
  return a.preset === b.preset
}
