/**
 * Größe, Lage und „maximiert“ eines Fensters je Umgebung (U15). Hier nur die
 * Entscheidung, was davon beim Öffnen gilt; gemerkt wird in
 * `window-state-store.ts`.
 */

interface Rectangle {
  x: number
  y: number
  width: number
  height: number
}

/** Darunter bricht die Kopfzeile um. */
export const MIN_SIZE = { width: 640, height: 420 } as const
export const DEFAULT_SIZE = { width: 1200, height: 800 } as const

export interface WindowState {
  /** Ohne Lage stellt das System das Fenster in die Mitte. */
  x?: number
  y?: number
  width: number
  height: number
  maximized: boolean
}

/** So viel vom Fenster muss auf einem Bildschirm liegen, damit man es greifen kann. */
const GRIP = { width: 120, height: 40 }

function overlap(a: Rectangle, b: Rectangle): { width: number; height: number } {
  return {
    width: Math.min(a.x + a.width, b.x + b.width) - Math.max(a.x, b.x),
    height: Math.min(a.y + a.height, b.y + b.height) - Math.max(a.y, b.y)
  }
}

const isNumber = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value)

/**
 * Was vom Gemerkten beim Öffnen gilt. Unlesbares ergibt die Standardgröße.
 * Liegt die Lage auf keinem der Bildschirme (`workAreas`) greifbar, etwa weil
 * ein Bildschirm fehlt, bleibt die Größe und das Fenster kommt in die Mitte.
 */
export function restoredState(saved: unknown, workAreas: readonly Rectangle[]): WindowState {
  const fallback: WindowState = { ...DEFAULT_SIZE, maximized: false }
  if (typeof saved !== 'object' || saved === null) return fallback
  const { x, y, width, height, maximized } = saved as Record<string, unknown>
  if (!isNumber(width) || !isNumber(height)) return fallback
  const size = {
    width: Math.max(MIN_SIZE.width, Math.round(width)),
    height: Math.max(MIN_SIZE.height, Math.round(height))
  }
  const state: WindowState = { ...size, maximized: maximized === true }
  if (!isNumber(x) || !isNumber(y)) return state
  // Die Titelleiste oben muss greifbar sein, nicht nur irgendeine Ecke.
  const top = { x: Math.round(x), y: Math.round(y), width: size.width, height: GRIP.height }
  const visible = workAreas.some((area) => {
    const shared = overlap(top, area)
    return shared.width >= GRIP.width && shared.height >= GRIP.height
  })
  return visible ? { ...state, x: top.x, y: top.y } : state
}
