/** Die neun Pfeilspitzen als Zeichenanweisung für `<marker>`; rein, ohne Oberfläche. */
import type { ARROWS } from '../../../shared/canvas/model'

export type Arrow = (typeof ARROWS)[number]

export type MarkerShape =
  | { element: 'path'; d: string; fill: 'solid' | 'outline' | 'stroke' }
  | { element: 'circle'; r: number; fill: 'solid' | 'outline' }

const SHAPES: Record<Arrow, MarkerShape> = {
  triangle: { element: 'path', d: 'M 0 0 L 10 5 L 0 10 Z', fill: 'solid' },
  'triangle-outline': { element: 'path', d: 'M 0.8 0.8 L 9.2 5 L 0.8 9.2 Z', fill: 'outline' },
  'thin-triangle': { element: 'path', d: 'M 0 2 L 10 5 L 0 8 Z', fill: 'solid' },
  'halved-triangle': { element: 'path', d: 'M 0 0 L 10 5 L 0 5 Z', fill: 'solid' },
  diamond: { element: 'path', d: 'M 0 5 L 5 0 L 10 5 L 5 10 Z', fill: 'solid' },
  'diamond-outline': { element: 'path', d: 'M 0.8 5 L 5 0.8 L 9.2 5 L 5 9.2 Z', fill: 'outline' },
  circle: { element: 'circle', r: 4.2, fill: 'solid' },
  'circle-outline': { element: 'circle', r: 3.8, fill: 'outline' },
  blunt: { element: 'path', d: 'M 5 0 L 5 10', fill: 'stroke' }
}

export function markerShape(arrow: Arrow): MarkerShape {
  return SHAPES[arrow]
}

/** Wie weit die Spitze ins Ziel ragt: Der stumpfe Strich sitzt in der Mitte, alle anderen mit der Spitze am Rand. */
export function markerRefX(arrow: Arrow): number {
  return arrow === 'blunt' ? 5 : 10
}

/** Die Spitze als Element für die Vorlage: Tag, Attribute und Aussehen (gefüllt, umrandet oder nur ein Strich). */
export function markerTip(arrow: Arrow): { tag: 'path' | 'circle'; attrs: Record<string, string>; look: 'solid' | 'outline' | 'stroke' } {
  const shape = SHAPES[arrow]
  if (shape.element === 'circle') return { tag: 'circle', attrs: { cx: '5', cy: '5', r: String(shape.r) }, look: shape.fill }
  return { tag: 'path', attrs: { d: shape.d }, look: shape.fill }
}
