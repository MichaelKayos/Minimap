/**
 * Die Lage eines Gastes (design-studio/10, Spike 03): Die Oberfläche meldet ihr
 * Rechteck in CSS-Pixeln ohne Zoom, der Hauptprozess rechnet mit dem Zoom der
 * App-Seite und rundet die Kanten nach außen (`cover`). Mit `round` blieb bei
 * Skalierung 2 und Zoom 0,8 oder 1,25 ein Streifen der Gastfläche sichtbar; nach
 * außen steht die View höchstens 1 DIP über. Ohne Electron, damit es sich ohne
 * Fenster prüfen lässt.
 */
import type { ViewportSize } from '../../../shared/browser'
import type { CssRect, Geometry } from '../../ports/browser-host'

/** Ganze DIP, wie `View.setBounds` sie nimmt. */
interface Bounds {
  x: number
  y: number
  width: number
  height: number
}

/** Rechenrauschen wie 0,8 × 125 = 100,00000000000001 zählt nicht als eigene Kante. */
const settle = (value: number): number => Math.round(value * 1e6) / 1e6

/** Das Rechteck × Zoom, links und oben abgerundet, rechts und unten aufgerundet. */
export function coverBounds(rect: CssRect, zoom: number): Bounds {
  const left = Math.floor(settle(rect.x * zoom))
  const top = Math.floor(settle(rect.y * zoom))
  const right = Math.ceil(settle((rect.x + rect.width) * zoom))
  const bottom = Math.ceil(settle((rect.y + rect.height) * zoom))
  return { x: left, y: top, width: right - left, height: bottom - top }
}

/** Die letzte Meldung gewinnt: eine gleiche oder ältere Generation wird verworfen. */
export function isNewerGeometry(last: Geometry | undefined, next: Geometry): boolean {
  return !last || next.generation > last.generation
}

/** Die Parameter von `Emulation.setDeviceMetricsOverride`. */
export interface DeviceMetrics {
  width: number
  height: number
  /** 0: die Skalierung des Bildschirms bleibt (`devicePixelRatio` unverändert). */
  deviceScaleFactor: 0
  mobile: false
  scale: number
}

/**
 * Bounds und Emulation einer View (design-studio/12). Ohne Layoutgröße wie
 * bisher nach außen gerundet. Mit Layoutgröße zeigt die View die Seite über
 * `Emulation.setDeviceMetricsOverride`: Die Seite sieht genau die Layoutgröße
 * (`innerWidth`, Media Queries), `scale` verkleinert nur das Bild.
 *
 * Gewählt statt `setZoomFactor` am Gast (S16), weil der Zoom in Chromium je
 * Herkunft in der Session gilt (zwei Tabs derselben Quelle teilen die Partition,
 * könnten also keinen eigenen Maßstab haben), `devicePixelRatio` der Seite
 * ändert und `innerWidth` nur als Quotient aus View und Zoom träfe. Gemessen
 * mit Electron 45.7.0 (Skalierung 2): `innerWidth` genau die Layoutbreite, das
 * Bild füllt die View, die Emulation bleibt über Neuladen und Wechsel der
 * Herkunft bestehen. Nach Absturz und neuem Anhängen setzt der Gast sie neu.
 *
 * Die Kanten werden hier gerundet statt nach außen: Bei ganzen Maßen ergibt das
 * genau den Maßstab 1, sonst wäre die Seite um ein DIP gestreckt und unscharf.
 * Der Rahmen um eine verkleinerte Seite hat die Farbe der Fläche; ein halbes DIP
 * an seinem Rand fällt nicht auf. Der größere der beiden Maßstäbe lässt das Bild
 * die View ganz decken.
 */
export function placementOf(
  rect: CssRect,
  zoom: number,
  layout?: ViewportSize
): { bounds: Bounds; metrics?: DeviceMetrics } {
  if (!layout) return { bounds: coverBounds(rect, zoom) }
  const left = Math.round(settle(rect.x * zoom))
  const top = Math.round(settle(rect.y * zoom))
  const width = Math.round(settle((rect.x + rect.width) * zoom)) - left
  const height = Math.round(settle((rect.y + rect.height) * zoom)) - top
  const scale = Math.max(width / layout.width, height / layout.height)
  return {
    bounds: { x: left, y: top, width, height },
    metrics: { width: layout.width, height: layout.height, deviceScaleFactor: 0, mobile: false, scale }
  }
}

/**
 * Bounds einer View in ihrem Ausschnitt (agent-driven-interactions/review): `frame` ist die Fläche des umgebenden
 * Containers im Fenster, `inner` die View darin, relativ dazu. Ohne `clip` deckt der Container die View genau. Mit
 * `clip` steht er nur über dem sichtbaren Teil und schneidet die View ab; die View behält Größe und Lage, die Seite
 * rückt also nicht und behält ihre Layoutgröße.
 */
export function clippedPlacement(
  rect: CssRect,
  zoom: number,
  layout?: ViewportSize,
  clip?: CssRect
): { frame: Bounds; inner: Bounds; metrics?: DeviceMetrics } {
  const { bounds, metrics } = placementOf(rect, zoom, layout)
  const frame = clip ? intersectBounds(bounds, coverBounds(clip, zoom)) : bounds
  const inner = { x: bounds.x - frame.x, y: bounds.y - frame.y, width: bounds.width, height: bounds.height }
  return { frame, inner, ...(metrics && { metrics }) }
}

/** Die Schnittmenge zweier Bounds; leer mit Breite oder Höhe 0. */
function intersectBounds(a: Bounds, b: Bounds): Bounds {
  const x = Math.max(a.x, b.x)
  const y = Math.max(a.y, b.y)
  const width = Math.max(0, Math.min(a.x + a.width, b.x + b.width) - x)
  const height = Math.max(0, Math.min(a.y + a.height, b.y + b.height) - y)
  return { x, y, width, height }
}

/**
 * Der Teil der Aufnahme von `capturePage`, den die View zeigt. Mit Emulation und
 * Maßstab unter 1 ist das Bild so groß wie die Layoutgröße in Gerätepixeln, die
 * Seite steht aber verkleinert oben links (gemessen mit Electron 45.7.0,
 * Skalierung 2: 1440 × 900 mit Maßstab 0,4 ergibt ein Bild 2880 × 1800, Inhalt in
 * 1152 × 720). Ohne Emulation ist das ganze Bild die View: `undefined`.
 */
export function shownPart(
  image: { width: number; height: number },
  metrics: DeviceMetrics | undefined,
  view: { width: number; height: number }
): Bounds | undefined {
  if (!metrics || metrics.width <= 0 || view.width <= 0) return undefined
  const pixelsPerDip = image.width / metrics.width
  const width = Math.min(image.width, Math.round(view.width * pixelsPerDip))
  const height = Math.min(image.height, Math.round(view.height * pixelsPerDip))
  return width < image.width || height < image.height ? { x: 0, y: 0, width, height } : undefined
}

/**
 * Die Emulation für eine Breite aus `dev_resize` in einer View der Größe `view` (agent-driven-interactions/62, 63):
 * dieselbe Layoutgröße, der Maßstab passt die ganze Seite in die View, wie beim Größenwechsel selbst
 * (`createGuestControl`). So hält die Breite, wenn das Fenster den Prüftab neu platziert.
 */
export function resizedMetrics(layout: ViewportSize, view: { width: number; height: number }): DeviceMetrics {
  const scale = view.width > 0 && view.height > 0 ? Math.min(view.width / layout.width, view.height / layout.height) : 1
  return { width: layout.width, height: layout.height, deviceScaleFactor: 0, mobile: false, scale }
}
