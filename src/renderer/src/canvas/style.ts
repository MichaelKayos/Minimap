/** Liest die `styleAttributes` von Knoten und Kanten; Fremdes und Falsches gilt als Standard. */
import {
  ARROWS,
  BORDERS,
  PATHFINDING,
  PATHS,
  SHAPES,
  TEXT_ALIGNS,
  type CanvasEdge,
  type CanvasNode
} from '../../../shared/canvas/model'

function pick<T extends string>(list: readonly T[], value: unknown): T | undefined {
  return typeof value === 'string' ? list.find((item) => item === value) : undefined
}

export function nodeStyle(node: CanvasNode): {
  shape: (typeof SHAPES)[number]
  border: (typeof BORDERS)[number]
  align: (typeof TEXT_ALIGNS)[number]
} {
  const a = node.styleAttributes ?? {}
  return {
    shape: pick(SHAPES, a['shape']) ?? 'rectangle',
    border: pick(BORDERS, a['border']) ?? 'solid',
    align: pick(TEXT_ALIGNS, a['textAlign']) ?? 'left'
  }
}

export function edgeStyle(edge: CanvasEdge): {
  path: (typeof PATHS)[number]
  arrow: (typeof ARROWS)[number]
  pathfinding: (typeof PATHFINDING)[number]
  fromEnd: 'none' | 'arrow'
  toEnd: 'none' | 'arrow'
} {
  const a = edge.styleAttributes ?? {}
  return {
    path: pick(PATHS, a['path']) ?? 'solid',
    arrow: pick(ARROWS, a['arrow']) ?? 'triangle',
    pathfinding: pick(PATHFINDING, a['pathfindingMethod']) ?? 'bezier',
    // JSON Canvas: ohne Angabe zeigt die Kante nur am Ziel einen Pfeil.
    fromEnd: edge.fromEnd === 'arrow' ? 'arrow' : 'none',
    toEnd: edge.toEnd === 'none' ? 'none' : 'arrow'
  }
}
