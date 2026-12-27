/** Der Rahmen um eine fertig angeordnete Szene. */
import type { C4Point } from '../../../interactions/c4/route'
import type { Scene } from '../../scene'

const MARGIN = 2

/** Verschiebt alles so, dass die Zeichnung bei `MARGIN` beginnt, und misst sie. */
export function framed(scene: Omit<Scene, 'width' | 'height'>): Scene {
  const rects = [...scene.boxes, ...scene.groups, ...scene.lines.map(({ label }) => label.area)]
  const points = scene.lines.flatMap((line) => line.points)
  const left = Math.min(...rects.map(({ x }) => x), ...points.map(([x]) => x)) - MARGIN
  const top = Math.min(...rects.map(({ y }) => y), ...points.map(([, y]) => y)) - MARGIN
  const right = Math.max(...rects.map(({ x, width }) => x + width), ...points.map(([x]) => x)) + MARGIN
  const bottom = Math.max(...rects.map(({ y, height }) => y + height), ...points.map(([, y]) => y)) + MARGIN
  const moved = <T extends { x: number; y: number }>(rect: T): T => ({ ...rect, x: rect.x - left, y: rect.y - top })
  return {
    width: Math.ceil(right - left),
    height: Math.ceil(bottom - top),
    groups: scene.groups.map((group) => ({ ...moved(group), headX: group.headX - left })),
    boxes: scene.boxes.map(moved),
    guides: scene.guides,
    lines: scene.lines.map((line) => ({
      ...line,
      label: { ...line.label, area: moved(line.label.area) },
      points: line.points.map(([x, y]): C4Point => [x - left, y - top])
    }))
  }
}
