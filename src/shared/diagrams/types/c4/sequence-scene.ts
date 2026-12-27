/**
 * Der Ablauf: die Beteiligten nebeneinander mit ihren Lebenslinien, die Schritte untereinander. So liest sich die
 * Reihenfolge von oben nach unten; im Layout der übrigen Sichten stünde sie nur als Nummer an den Linien.
 */
import type { C4ResolvedView } from '../../../interactions/c4/resolve'
import type { C4Point } from '../../../interactions/c4/route'
import type { DiagramWords } from '../../diagram-type'
import { LINE, READABLE_WIDTH, TEXT, type Scene, type SceneLine } from '../../scene'
import { wrapText } from '../../wrap-text'
import { cardHeight, cardOf, linkText } from './card'

/** Der Abstand der Lebenslinien; bis sieben Beteiligte rücken sie zusammen, damit das Bild lesbar bleibt. */
const COLUMN = { most: 272, least: 208 }
const BOX = { most: 212, gap: 24 }
const MARGIN = 2
const STEP_GAP = 28
const LOOP = { width: 36, height: 28 }

/** Unter dieser ID nennt der Fokus genau einen Schritt, auch wenn sich seine Beziehung wiederholt. */
export const stepId = (step: number): string => `step:${step}`

/** Die Szene eines Ablaufs. */
export function sequenceScene(shown: C4ResolvedView, words: DiagramWords): Scene {
  const share = Math.floor((READABLE_WIDTH - 2 * MARGIN) / shown.elements.length)
  const column = share < COLUMN.least ? COLUMN.most : Math.min(COLUMN.most, share)
  const boxWidth = Math.min(BOX.most, column - BOX.gap)
  const cards = shown.elements.map((item) =>
    cardOf(item, words, { width: boxWidth - 2 * TEXT.padX, label: 3, body: 3 })
  )
  const height = Math.max(...cards.map(cardHeight))
  const boxes = cards.map((card, index) => ({
    ...card,
    x: MARGIN + index * column,
    y: MARGIN,
    width: boxWidth,
    height
  }))
  const names = new Map(shown.elements.map(({ element }) => [element.id, element.label]))
  const middleOf = new Map(boxes.map((box) => [box.id, box.x + boxWidth / 2]))
  const top = MARGIN + height
  let y = top
  let width = 2 * MARGIN + (boxes.length - 1) * column + boxWidth
  const lines = shown.links.flatMap(({ relation, step = 0 }): SceneLine[] => {
    const [from, to] = [middleOf.get(relation.from), middleOf.get(relation.to)]
    if (from === undefined || to === undefined) return []
    const own = from === to
    const room = own ? column - LOOP.width - 24 : Math.abs(to - from) - 24
    const action = wrapText(words.stepped(step, relation.label), room, TEXT.body, 2)
    const protocol = wrapText(relation.protocol, room, TEXT.body, 1)
    const textHeight = (action.length + protocol.length) * LINE.edge
    y += STEP_GAP + textHeight
    const area = own
      ? { x: from + LOOP.width + 8, y: y - textHeight, width: room, height: textHeight }
      : { x: Math.min(from, to) + 12, y: y - textHeight - 5, width: room, height: textHeight }
    if (own) width = Math.max(width, area.x + room + MARGIN)
    const points: C4Point[] = own
      ? [
          [from, y - LOOP.height],
          [from + LOOP.width, y - LOOP.height],
          [from + LOOP.width, y],
          [from, y]
        ]
      : [
          [from, y],
          [to, y]
        ]
    const label = { area, action, protocol, place: own ? ('beside' as const) : ('center' as const), backdrop: true }
    const { title, assumed } = linkText(relation, names, words)
    const ids = [relation.id, stepId(step)]
    return [{ ids, from: relation.from, to: relation.to, points, title: words.stepped(step, title), assumed, label }]
  })
  const bottom = y + STEP_GAP
  return {
    width,
    height: bottom + MARGIN,
    boxes,
    groups: [],
    lines,
    guides: boxes.map(({ id, x }) => ({ id, x: x + boxWidth / 2, top, bottom }))
  }
}
