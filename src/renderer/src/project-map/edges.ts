import { parentId, type Index } from './layout'

function edgePath(from: DOMRect, to: DOMRect, box: DOMRect) {
  if (to.left >= from.left && to.left < from.right) {
    // Abzweigung in derselben Spalte: vom Fuß der Quelle senkrecht hinab, dann waagrecht hinein.
    const x = from.left - box.left + 7
    return `M${x} ${from.bottom - box.top} V${to.top + 16 - box.top} H${to.left - box.left}`
  }
  const x1 = from.right - box.left
  const y1 = from.top + Math.min(from.height / 2, 18) - box.top
  const x2 = to.left - box.left
  const y2 = to.top + Math.min(to.height / 2, 18) - box.top
  const mid = x2 > x1 ? (x1 + x2) / 2 : x1 + 8
  return `M${x1} ${y1} C${mid} ${y1} ${mid} ${y2} ${x2} ${y2}`
}

export function edgePaths(index: Index, rects: Map<string, DOMRect>, box: DOMRect, zoom: 'in' | 'out') {
  const paths: string[] = []
  for (const [id, to] of rects) {
    const node = index.byId.get(id)
    if (!node || (zoom === 'in' && node.stage === 'feature')) continue
    const sources = new Set(index.parents.get(id)?.map((n) => n.id))
    const parent = parentId(index, node)
    if (parent) sources.add(parent)
    for (const source of sources) {
      const from = rects.get(source)
      if (from) paths.push(edgePath(from, to, box))
    }
  }
  return paths
}
