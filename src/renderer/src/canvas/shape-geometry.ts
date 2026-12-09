/** Die Umrisse der Knotenformen; rein, ohne Oberfläche. Ein Abstand von 1 hält die Linie im Bild. */
import type { SHAPES } from '../../../shared/canvas/model'

type ShapeGeometry =
  | { kind: 'rect'; rx: number }
  | { kind: 'ellipse' }
  | { kind: 'path'; d: string }

/** Die Größe, die eine Form mindestens bekommt. */
export const MIN_SHAPE_SIZE = 4

export function shapeGeometry(shape: (typeof SHAPES)[number], width: number, height: number): ShapeGeometry {
  const W = Math.max(width, MIN_SHAPE_SIZE)
  const H = Math.max(height, MIN_SHAPE_SIZE)
  switch (shape) {
    case 'pill':
      return { kind: 'rect', rx: H / 2 }
    case 'diamond':
      return { kind: 'path', d: `M ${W / 2} 1 L ${W - 1} ${H / 2} L ${W / 2} ${H - 1} L 1 ${H / 2} Z` }
    case 'parallelogram': {
      const s = Math.min(W * 0.2, 40)
      return { kind: 'path', d: `M ${s} 1 L ${W - 1} 1 L ${W - s} ${H - 1} L 1 ${H - 1} Z` }
    }
    case 'circle':
      return { kind: 'ellipse' }
    case 'predefined-process': {
      const x = Math.min(14, W * 0.1)
      return { kind: 'path', d: `M 1 1 H ${W - 1} V ${H - 1} H 1 Z M ${x} 1 V ${H - 1} M ${W - x} 1 V ${H - 1}` }
    }
    case 'document': {
      const r = Math.min(16, H * 0.15)
      return { kind: 'path', d: `M 1 1 H ${W - 1} V ${H - r} Q ${W * 0.75} ${H} ${W / 2} ${H - r} T 1 ${H - r} Z` }
    }
    case 'database': {
      const ry = Math.min(14, H * 0.12)
      const rx = W / 2 - 1
      return {
        kind: 'path',
        d: `M 1 ${ry} A ${rx} ${ry} 0 0 1 ${W - 1} ${ry} V ${H - ry} A ${rx} ${ry} 0 0 1 1 ${H - ry} Z M 1 ${ry} A ${rx} ${ry} 0 0 0 ${W - 1} ${ry}`
      }
    }
    case 'rectangle':
    default:
      return { kind: 'rect', rx: 8 }
  }
}
