/** Was eine Kante aus ihren Daten für die Anzeige entscheidet; rein, ohne Oberfläche. */
import { markerId } from './marker-id'
import type { edgeStyle } from './style'

const DASHES = { solid: undefined, 'long-dashed': '16 9', 'short-dashed': '6 6', dotted: '1 7' } as const

type EdgeLook = ReturnType<typeof edgeStyle>

/** Das `stroke-dasharray` der Strichart; die durchgezogene Linie hat keins. */
export function dashFor(path: EdgeLook['path']): string | undefined {
  return DASHES[path]
}

/** Der Verweis auf die Pfeilspitze an einem Ende, oder `undefined` ohne Spitze. */
export function markerRef(
  uid: string,
  arrow: string,
  color: string | undefined,
  end: 'none' | 'arrow'
): string | undefined {
  return end === 'arrow' ? `url(#${markerId(uid, arrow, color)})` : undefined
}

/** Die Mitte zwischen den Enden, bis die Mitte des Pfads gemessen ist. */
export function midpoint(a: { x: number; y: number }, b: { x: number; y: number }): { x: number; y: number } {
  return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 }
}
