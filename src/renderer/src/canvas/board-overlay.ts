/**
 * Was über der Zeichenfläche eines Whiteboards schwebt (whiteboard-canvas/07, Spec Entscheidungen 6
 * und 7): wo die Schnellaktionen über der Auswahl stehen und wie weit der Ausschnitt rückt, damit die
 * gewählte Karte sichtbar bleibt. Alles in Pixeln relativ zur Fläche; rein und ohne Oberfläche.
 */
import type { Box } from '../../../shared/canvas/geometry'

export interface ScreenRect {
  left: number
  top: number
  width: number
  height: number
}

type Size = { width: number; height: number }

/** Abstand der Schnellaktionen zur Auswahl; Platz für Anschlüsse und Griffe. */
export const QUICK_BAR_GAP = 14
/** So weit bleiben die Schnellaktionen vom rechten und unteren Rand. */
const EDGE = 8

/** Das Rechteck um alle Knoten auf der Fläche, aus Verschiebung und Zoom von Vue Flow. */
export function selectionRect(boxes: Box[], viewport: { x: number; y: number; zoom: number }): ScreenRect | undefined {
  if (boxes.length === 0) return undefined
  const left = Math.min(...boxes.map((b) => b.x))
  const top = Math.min(...boxes.map((b) => b.y))
  const right = Math.max(...boxes.map((b) => b.x + b.width))
  const bottom = Math.max(...boxes.map((b) => b.y + b.height))
  const { x, y, zoom } = viewport
  return { left: left * zoom + x, top: top * zoom + y, width: (right - left) * zoom, height: (bottom - top) * zoom }
}

const clamp = (value: number, min: number, max: number): number => Math.max(min, Math.min(value, max))

/**
 * Die linke obere Ecke der Schnellaktionen: mittig über der Auswahl, sonst darunter, sonst oben am Rand.
 * `reserve` hält links die Werkzeugleiste und oben die Kopfzeile frei. Liegt die Auswahl ganz außerhalb, keine.
 */
export function quickBarPlace(
  target: ScreenRect,
  bar: Size,
  area: Size,
  reserve: { left: number; top: number }
): { x: number; y: number } | undefined {
  const right = target.left + target.width
  const bottom = target.top + target.height
  if (right < 0 || bottom < 0 || target.left > area.width || target.top > area.height) return undefined
  const x = clamp(target.left + target.width / 2 - bar.width / 2, reserve.left, area.width - bar.width - EDGE)
  const above = target.top - bar.height - QUICK_BAR_GAP
  if (above >= reserve.top) return { x, y: above }
  const below = bottom + QUICK_BAR_GAP
  if (below + bar.height <= area.height - EDGE) return { x, y: below }
  return { x, y: reserve.top }
}

/** Wie weit sich das Ziel auf einer Achse bewegen muss, um mit `margin` Abstand in `[0, size]` zu liegen. */
function shift(start: number, length: number, size: number, margin: number): number {
  if (start < margin || length > size - 2 * margin) return margin - start
  const end = start + length
  return end > size - margin ? size - margin - end : 0
}

/**
 * Wie breit die Fläche ab ihrer linken Kante frei bleibt. Schmal liegt der Inspektor (`panel`) rechts über ihr
 * und verdeckt einen Teil; daneben beginnt er erst an ihrer rechten Kante und verdeckt nichts.
 */
export function uncoveredWidth(surface: { left: number; right: number }, panel: { left: number } | undefined): number {
  return Math.max(0, Math.min(surface.right, panel?.left ?? surface.right) - surface.left)
}

/** Um so viel verschiebt sich der Ausschnitt, damit die gewählte Karte ganz zu sehen ist. */
export function revealDelta(target: ScreenRect, area: Size, margin: number): { dx: number; dy: number } {
  return {
    dx: shift(target.left, target.width, area.width, margin),
    dy: shift(target.top, target.height, area.height, margin)
  }
}
