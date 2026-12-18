/**
 * Markieren über dem eingefrorenen Bild (design-studio/13, 14): Punkte der
 * Fläche in CSS-Pixel der Seite und Rahmen der Seite zurück in die Fläche. Die
 * Umrechnung nimmt die Layoutgröße, die der Hauptprozess mit der Aufnahme meldet,
 * nicht nur den Maßstab des Rahmens: Bei „An Fläche anpassen“ mit Zoom der App
 * 1,5 sieht die Seite 1,5 CSS-Pixel je Pixel der Fläche, obwohl der Rahmen den
 * Maßstab 1 hat.
 */
import type { ViewportSize } from '../../../shared/browser'
import type { PageRect } from '../../../shared/browser-marking'

/** Die ARIA-Rolle eines Ziels als Wort der Oberfläche („Überschrift“ statt `heading`); eine unbekannte bleibt, wie sie ist. */
export function roleWord(roles: Readonly<Record<string, string>>, role: string): string {
  return Object.hasOwn(roles, role) ? (roles[role] ?? role) : role
}

/** Wo die Fläche auf dem Bildschirm steht, in CSS-Pixeln der App (`getBoundingClientRect`). */
interface SurfaceBox {
  x: number
  y: number
  width: number
  height: number
}

/** Ein Punkt des Zeigers (CSS-Pixel der App) als Punkt im Viewport der Seite. */
export function pagePoint(
  client: { x: number; y: number },
  surface: SurfaceBox,
  viewport: ViewportSize
): { x: number; y: number } | undefined {
  if (surface.width <= 0 || surface.height <= 0) return undefined
  return {
    x: ((client.x - surface.x) * viewport.width) / surface.width,
    y: ((client.y - surface.y) * viewport.height) / surface.height
  }
}

/** Ein Rahmen im Viewport der Seite als Rahmen über der Fläche (Pixel der Fläche). */
export function surfaceRect(
  box: PageRect,
  surface: { width: number; height: number },
  viewport: ViewportSize
): PageRect {
  const sx = viewport.width > 0 ? surface.width / viewport.width : 0
  const sy = viewport.height > 0 ? surface.height / viewport.height : 0
  return { x: box.x * sx, y: box.y * sy, width: box.width * sx, height: box.height * sy }
}

/**
 * Was Esc im Markiermodus tut (Clickdummy C02): Eine Auswahl leert das erste Esc,
 * das zweite verlässt den Modus; im Durchsuchen nichts.
 */
export function escapeStep(mode: 'browse' | 'elements' | 'area', hasSelection: boolean): 'clear' | 'leave' | 'none' {
  if (mode === 'browse') return 'none'
  return hasSelection ? 'clear' : 'leave'
}
