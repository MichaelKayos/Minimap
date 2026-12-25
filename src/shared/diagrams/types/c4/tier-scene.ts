/**
 * Die Sichten mit Grenzen (Container, Komponenten, Code, Landschaft, Deployment): Zeilen von oben nach unten
 * (`tier-grid.ts`), Linien mit eigenen Bahnen (`tier-route.ts`), Beschriftungen neben ihrer Linie (`tier-labels.ts`).
 */
import type { C4Model } from '../../../interactions/c4/model'
import type { C4ResolvedView } from '../../../interactions/c4/resolve'
import { overlaps, type C4Rect } from '../../../interactions/c4/route'
import type { DiagramWords } from '../../diagram-type'
import { LINE, TEXT, type Scene, type SceneGroup } from '../../scene'
import { segmentRects } from '../../segments'
import { textWidth, wrapText } from '../../wrap-text'
import { cardHeight, cardOf, linkText, type Card } from './card'
import { framed } from './framed'
import { BOX_WIDTH, tierGrid, type Grid } from './tier-grid'
import { placeLabels } from './tier-labels'
import { routeTiers } from './tier-route'

const LABEL_WIDTH = 146
const HEAD_PAD = 14

/** Der Text einer Verbindung und die Fläche, die er braucht. */
function labelText(relation: { label: string; protocol: string }) {
  const action = wrapText(relation.label, LABEL_WIDTH, TEXT.body, 2)
  const protocol = wrapText(relation.protocol, LABEL_WIDTH, TEXT.body, 1)
  const rows = [...action, ...protocol]
  const width = Math.ceil(Math.max(...rows.map((row) => textWidth(row, TEXT.body))))
  return { action, protocol, size: { width, height: rows.length * LINE.edge } }
}

/** Die Köpfe der Grenzen; einer, durch den links eine Linie läuft, steht rechts, sonst an der ersten freien Stelle. */
function groupsOf(grid: Grid, rects: readonly C4Rect[], lines: readonly C4Rect[], words: DiagramWords): SceneGroup[] {
  return grid.groups.map(({ element }, index) => {
    const rect = rects[index]!
    const kind = words.elementKind[element.kind]
    const tail = kind ? textWidth(` · ${kind}`, TEXT.body) : 0
    const [label = ''] = wrapText(element.label, rect.width - 2 * HEAD_PAD - tail, TEXT.body, 1, true)
    const width = textWidth(label, TEXT.body, true) + tail
    const [left, right] = [rect.x + HEAD_PAD, rect.x + rect.width - HEAD_PAD - width]
    const isFree = (x: number) => !lines.some((line) => overlaps(line, { x, y: rect.y + 6, width, height: LINE.label }))
    const between = Array.from(
      { length: Math.max(0, Math.floor((right - left) / 8)) },
      (_none, step) => left + step * 8
    )
    const headX = Math.round([left, right, ...between].find(isFree) ?? left)
    return { id: element.id, ...rect, label, kind, headX }
  })
}

const headRect = ({ headX, y, label, kind }: SceneGroup): C4Rect => ({
  x: headX,
  y: y + 4,
  width: textWidth(`${label} · ${kind}`, TEXT.body, true),
  height: LINE.label
})

/** Die vier Kanten einer Grenze als schmale Flächen. */
const borderRects = ({ x, y, width, height }: C4Rect): C4Rect[] => [
  { x, y: y - 2, width, height: 4 },
  { x, y: y + height - 2, width, height: 4 },
  { x: x - 2, y, width: 4, height },
  { x: x + width - 2, y, width: 4, height }
]

/** Die Szene einer Sicht mit Grenzen. */
export function tierScene(model: C4Model, shown: C4ResolvedView, words: DiagramWords): Scene {
  const grid = tierGrid(model, shown)
  const room = { width: BOX_WIDTH - 2 * TEXT.padX, label: 2, body: 3 }
  const cards = new Map<string, Card>(shown.elements.map((item) => [item.element.id, cardOf(item, words, room)]))
  const names = new Map(shown.elements.map(({ element }) => [element.id, element.label]))
  const heights = Array.from({ length: grid.rows }, (_none, row) =>
    Math.max(...grid.boxes.filter((box) => box.row === row).map(({ id }) => cardHeight(cards.get(id)!)))
  )
  const texts = shown.links.map(({ relation }) => labelText(relation))
  const labelHeight = Math.max(0, ...texts.map(({ size }) => size.height))
  const routes = routeTiers(
    grid,
    shown.links.map(({ relation }) => relation),
    heights,
    labelHeight
  )

  const boxes = grid.boxes.map(({ id, row, x }) => ({
    ...cards.get(id)!,
    x,
    y: routes.tops[row]!,
    width: BOX_WIDTH,
    height: heights[row]!
  }))
  const segments = routes.lines.flatMap(({ points }) => segmentRects(points))
  const groups = groupsOf(grid, routes.groupRects, segments, words)
  const spots = placeLabels(
    routes.lines.map(({ index, points, labelAt }) => {
      const { from, to } = shown.links[index]!.relation
      const down = grid.boxes.find(({ id }) => id === from)!.row <= grid.boxes.find(({ id }) => id === to)!.row
      return { points, size: texts[index]!.size, fromEnd: (labelAt === 'lower') === down }
    }),
    { solid: [...boxes, ...groups.map(headRect)], soft: groups.flatMap(borderRects) },
    routes.height + LINE.edge
  )
  const lines = routes.lines.map(({ index, points }, at) => {
    const { relation } = shown.links[index]!
    const { action, protocol } = texts[index]!
    const { from, to } = relation
    return {
      ids: [relation.id],
      from,
      to,
      points,
      ...linkText(relation, names, words),
      label: { ...spots[at]!, action, protocol }
    }
  })
  return framed({ boxes, groups, lines, guides: [] })
}
