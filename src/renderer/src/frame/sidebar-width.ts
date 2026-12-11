/**
 * Wie breit die Seitenleiste ist und wie weit man sie ziehen darf. Die Grenzen
 * teilt sich die Oberfläche mit dem Hauptprozess (`shared/sidebar-width`).
 */
import { SIDEBAR_DEFAULT_WIDTH, SIDEBAR_MAX_WIDTH, SIDEBAR_MIN_WIDTH } from '../../../shared/sidebar-width'

export const DEFAULT_WIDTH = SIDEBAR_DEFAULT_WIDTH
export const MIN_WIDTH = SIDEBAR_MIN_WIDTH
export const MAX_ABS_WIDTH = SIDEBAR_MAX_WIDTH

/** Pixel Schritt je Pfeiltaste, mit Umschalt der große. */
const STEP = 16
const BIG_STEP = 64
/** Abstand zum Fensterrand, wenn die Seitenleiste als Schublade über dem Inhalt liegt. */
const DRAWER_MARGIN = 24

/** Höchstens die Hälfte des Fensters, nie mehr als 480 und nie unter dem Mindestwert. */
export function maxWidthFor(windowWidth: number): number {
  return Math.max(MIN_WIDTH, Math.min(MAX_ABS_WIDTH, Math.floor(windowWidth * 0.5)))
}

/** Was gezeigt wird. Ein schmales Fenster kürzt nur die Anzeige, die gemerkte Breite bleibt. */
export function shownWidth(stored: number, windowWidth: number): number {
  return Math.min(Math.max(stored, MIN_WIDTH), maxWidthFor(windowWidth))
}

/** Die neue Breite nach einer Taste, oder `undefined`, wenn die Taste nichts ändert. */
export function stepWidth(
  current: number,
  key: string,
  shift: boolean,
  windowWidth: number,
  { side = 'left', max = maxWidthFor(windowWidth) }: { side?: 'left' | 'right'; max?: number } = {}
): number | undefined {
  const step = (shift ? BIG_STEP : STEP) * (side === 'right' ? -1 : 1)
  switch (key) {
    case 'ArrowLeft':
      return Math.min(max, Math.max(MIN_WIDTH, current - step))
    case 'ArrowRight':
      return Math.min(max, Math.max(MIN_WIDTH, current + step))
    case 'Home':
      return MIN_WIDTH
    case 'End':
      return max
    case 'Enter':
      return DEFAULT_WIDTH
    default:
      return undefined
  }
}

/** Als Schublade in einem schmalen Fenster: gemerkte Breite, aber mit Rand zum Fensterrand. */
export function drawerWidth(stored: number, windowWidth: number): number {
  return Math.min(stored, windowWidth - DRAWER_MARGIN)
}
