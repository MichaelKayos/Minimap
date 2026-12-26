import { describe, expect, it } from 'vitest'
import { mindmap, NODE } from '@src/renderer/src/phone/sessions/mindmap'

const node = (id: string, ...from: string[]) => ({ id, from })
const maps = {
  'ein Chat': [node('a')],
  'zwei Ebenen': [node('a'), node('b', 'a'), node('c', 'a'), node('d', 'b'), node('e', 'b')],
  zusammengeführt: [node('a'), node('b', 'a'), node('c', 'a'), node('d', 'b'), node('e', 'd', 'c'), node('f', 'e')],
  'Ursprung und Zweig zusammen': [node('a'), node('b', 'a'), node('c', 'b'), node('d', 'a', 'c'), node('e', 'a', 'd')],
  'zweimal zusammengeführt': [
    node('a'),
    node('b', 'a'),
    node('c', 'a'),
    node('d', 'a'),
    node('e', 'b', 'c'),
    node('f', 'c', 'd'),
    node('g', 'e', 'f', 'b')
  ]
}

/** Punkte einer Linie, dicht genug, um einen Knoten nicht zu übersehen. */
function points(path: string): [number, number][] {
  const found: [number, number][] = []
  let [x, y] = [0, 0]
  for (const [, command, args] of path.matchAll(/([MCH])([^MCH]+)/g)) {
    const n = args!.trim().split(/\s+/).map(Number)
    const [fromX, fromY] = [x, y]
    if (command === 'H') n.push(y)
    ;[x, y] = [n.at(-2)!, n.at(-1)!]
    if (command === 'M') continue
    for (let step = 0; step <= 40; step++) {
      const t = step / 40
      const at = (one: number, two: number, three: number, four: number): number =>
        one * (1 - t) ** 3 + 3 * two * t * (1 - t) ** 2 + 3 * three * t ** 2 * (1 - t) + four * t ** 3
      if (command === 'H') found.push([fromX + (x - fromX) * t, y])
      else found.push([at(fromX, n[0]!, n[2]!, x), at(fromY, n[1]!, n[3]!, y)])
    }
  }
  return found
}

describe.each(Object.entries(maps))('%s', (_name, nodes) => {
  const { places, lines, width, height } = mindmap(nodes)

  it('gibt jedem Knoten seinen Platz, ohne Überdeckung und innerhalb der Karte', () => {
    expect(places.map(({ id }) => id)).toEqual(nodes.map(({ id }) => id))
    for (const a of places) {
      expect(a.x >= 0 && a.y >= 0 && a.x + NODE.width <= width && a.y + NODE.height <= height).toBe(true)
      for (const b of places) {
        if (a === b) continue
        expect(Math.abs(a.x - b.x) >= NODE.width || Math.abs(a.y - b.y) >= NODE.height).toBe(true)
      }
    }
  })

  it('verbindet jeden mit allem, woraus er entstand, und läuft hinter keinem fremden Knoten durch', () => {
    expect(lines.map(({ from, to }) => `${from}${to}`)).toEqual(
      nodes.flatMap(({ id, from }) => from.map((before) => `${before}${id}`))
    )
    for (const { from, to, path } of lines) {
      const others = places.filter(({ id }) => id !== from && id !== to)
      const hidden = points(path).filter(([x, y]) =>
        others.some((at) => x > at.x && x < at.x + NODE.width && y > at.y && y < at.y + NODE.height)
      )
      expect(hidden, `${from} → ${to}`).toEqual([])
    }
  })
})
