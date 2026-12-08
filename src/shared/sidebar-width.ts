/** Grenzen der Seitenleistenbreite in Pixeln; Hauptprozess, Vertrag und Oberfläche teilen sie. */
export const SIDEBAR_MIN_WIDTH = 200
export const SIDEBAR_MAX_WIDTH = 480
export const SIDEBAR_DEFAULT_WIDTH = 252

/** Eine gespeicherte Breite: ganze Pixel in den Grenzen; alles andere gilt als nicht gesetzt. */
export function normalizeSidebarWidth(value: unknown): number | undefined {
  if (typeof value !== 'number' || !Number.isFinite(value)) return undefined
  return Math.min(SIDEBAR_MAX_WIDTH, Math.max(SIDEBAR_MIN_WIDTH, Math.round(value)))
}
