/**
 * Mängel, die man sonst erst im Bild sieht: gekürzter oder im Wort gebrochener Text, eine Beschriftung über einer
 * fremden Linie, ein Bild, das verkleinert nicht mehr zu lesen ist. Gelesen aus der fertigen Szene, also für jeden Typ.
 */
import { overlaps } from '../interactions/c4/route'
import { READABLE_WIDTH, type Scene } from './scene'
import { segmentRects } from './segments'

interface SceneHint {
  rule: 'text_cut' | 'word_broken' | 'label_over_line' | 'too_wide'
  /** Das Teil; fehlt es, gilt der Hinweis der ganzen Sicht. */
  target?: string
}

/** Was der Umbruch dem Text angetan hat; `whole` ist der ganze Text des Teils. */
function textRules(whole: string, texts: readonly (readonly string[])[]): SceneHint['rule'][] {
  const full = whole.replace(/\s+/g, ' ')
  const damaged = texts.map((rows) => rows.join(' ')).filter((shown) => !full.includes(shown))
  return [...new Set(damaged.map((shown) => (shown.endsWith('…') ? 'text_cut' : 'word_broken')))]
}

/** Die Hinweise einer Szene, je Teil und Regel höchstens einer. */
export function sceneHints({ width, boxes, lines }: Scene): SceneHint[] {
  const segments = lines.map(({ points }) => segmentRects(points))
  return [
    ...(width > READABLE_WIDTH ? [{ rule: 'too_wide' as const }] : []),
    ...boxes.flatMap(({ id, title, label, note, body }) =>
      textRules(title, [label, note === undefined ? [] : [note], body]).map((rule) => ({ rule, target: id }))
    ),
    ...lines.flatMap(({ ids, title, label }, index) => {
      // Die Schrittnummer steht im Satz woanders als in der Beschriftung.
      const action = label.action.map((row, at) => (at ? row : row.replace(/^\d+\. /, '')))
      const covers = segments.some((rects, at) => at !== index && rects.some((rect) => overlaps(label.area, rect)))
      const rules = [...textRules(title, [action, label.protocol]), ...(covers ? ['label_over_line' as const] : [])]
      const target = ids.at(-1)
      return target === undefined ? [] : rules.map((rule) => ({ rule, target }))
    })
  ]
}
