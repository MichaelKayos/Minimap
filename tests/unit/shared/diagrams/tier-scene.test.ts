// Das Layout der Sichten mit Grenzen: Was für jedes Modell gelten muss (nichts überdeckt sich, keine Linie läuft durch
// einen fremden Kasten, jede Grenze umschließt genau ihre Elemente), geprüft an festen und an gewürfelten Modellen.
import { describe, expect, it } from 'vitest'
import type { Scene } from '@src/shared/diagrams/scene'
import { tierScene } from '@src/shared/diagrams/types/c4/tier-scene'
import { DIAGRAM_WORDS } from '@src/shared/diagrams/words'
import { readC4Model } from '@src/shared/interactions/c4/read'
import { resolveC4View } from '@src/shared/interactions/c4/resolve'
import { blockedBy, overlaps, type C4Rect } from '@src/shared/interactions/c4/route'
import { exampleModel } from '../interactions/c4/c4.testutil'

interface Element {
  id: string
  kind: 'person' | 'system' | 'container' | 'component'
  parent?: string
}

const words = DIAGRAM_WORDS.de.picture

/** Die Szene der Komponenten von `api` und ihrer Umgebung mit den Verbindungen `pairs`. */
function sceneOf(members: Element[], pairs: [string, string][]): Scene {
  const frame: Element[] = [
    { id: 'shop', kind: 'system' },
    { id: 'api', kind: 'container', parent: 'shop' }
  ]
  const elements = [...frame, ...members].map((element) => ({
    ...element,
    label: `Teil ${element.id} mit Namen`,
    description: 'nimmt Aufträge an und gibt sie weiter',
    ...(element.kind === 'person' || element.kind === 'system' ? {} : { technology: 'Node' })
  }))
  const relations = pairs.map(([from, to], index) => ({
    id: `r${index}`,
    from,
    to,
    label: 'fragt den Stand ab',
    protocol: 'HTTPS'
  }))
  const view = { id: 'v', kind: 'component', title: 'T', scope: 'api', members: members.map(({ id }) => id) }
  const read = readC4Model({
    title: 'T',
    revision: 'r1',
    elements,
    relations,
    views: [{ ...view, links: relations.map(({ id }) => id) }]
  })
  if ('reason' in read) throw new Error(`${read.rule} an ${read.path}`)
  return tierScene(read.model, resolveC4View(read.model, 'v')!, words)
}

const contains = (outer: C4Rect, inner: C4Rect): boolean =>
  outer.x <= inner.x &&
  outer.y <= inner.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height

function expectClear({ boxes, lines, groups, width, height }: Scene, inGroup: (group: string, box: string) => boolean) {
  const areas = lines.map(({ label }) => label.area)
  for (const [index, box] of boxes.entries()) {
    for (const other of boxes.slice(index + 1)) expect(overlaps(box, other), `${box.id}, ${other.id}`).toBe(false)
    for (const group of groups) {
      const check = inGroup(group.id, box.id) ? contains(group, box) : !overlaps(group, box)
      expect(check, `${box.id} zu ${group.id}`).toBe(true)
    }
  }
  for (const [index, line] of lines.entries()) {
    const name = `${line.from} nach ${line.to}`
    const others = boxes.filter(({ id }) => id !== line.from && id !== line.to)
    expect(blockedBy(line.points, others), name).toBe(false)
    for (const box of boxes) expect(overlaps(areas[index]!, box), `Beschriftung ${name} auf ${box.id}`).toBe(false)
    for (const other of areas.slice(index + 1)) expect(overlaps(areas[index]!, other), name).toBe(false)
  }
  for (const rect of [...boxes, ...groups, ...areas]) expect(contains({ x: 0, y: 0, width, height }, rect)).toBe(true)
}

const component = (id: string): Element => ({ id, kind: 'component', parent: 'api' })
const container = (id: string): Element => ({ id, kind: 'container', parent: 'shop' })

describe('tierScene', () => {
  it('umschließt mit jeder Grenze genau ihre Elemente, auch zwei Ebenen tief', () => {
    const scene = sceneOf(
      [
        { id: 'user', kind: 'person' },
        container('web'),
        component('a'),
        component('b'),
        { id: 'mail', kind: 'system' }
      ],
      [
        ['user', 'web'],
        ['web', 'a'],
        ['a', 'b'],
        ['b', 'mail']
      ]
    )
    expect(scene.groups.map(({ id }) => id)).toEqual(['shop', 'api'])
    expectClear(scene, (group, box) => (group === 'api' ? ['a', 'b'] : ['a', 'b', 'web']).includes(box))
    const top = (id: string) => scene.boxes.find((box) => box.id === id)!.y
    expect(['user', 'web', 'a', 'b', 'mail'].map(top)).toEqual(
      ['user', 'web', 'a', 'b', 'mail'].map(top).toSorted((x, y) => x - y)
    )
  })

  it('führt Kreise, Hin und Rück und Verbindungen auf sich selbst', () => {
    const pairs: [string, string][] = [
      ['a', 'b'],
      ['b', 'c'],
      ['c', 'a'],
      ['b', 'a'],
      ['b', 'b']
    ]
    const scene = sceneOf(['a', 'b', 'c'].map(component), pairs)
    expect(scene.lines).toHaveLength(5)
    expectClear(scene, () => true)
  })

  it('bleibt mit vielen gleichrangigen Teilen schmal genug zum Lesen', () => {
    const ids = Array.from({ length: 12 }, (_none, index) => `t${index}`)
    const scene = sceneOf(
      [component('a'), ...ids.map(component)],
      ids.map((id): [string, string] => ['a', id])
    )
    expect(scene.width).toBeLessThanOrEqual(1300)
    expectClear(scene, () => true)
  })

  it.each(exampleModel().views.map(({ id }) => id))('zeichnet %s des Beispielmodells ohne Überdeckung', (id) => {
    const model = exampleModel()
    const shown = resolveC4View(model, id)!
    if (shown.view.kind === 'context' || shown.view.kind === 'dynamic') return
    const parents = new Map(model.elements.map((element) => [element.id, element.parent]))
    const inside = (group: string, box: string): boolean => {
      for (let at = parents.get(box); at; at = parents.get(at)) if (at === group) return true
      return false
    }
    expectClear(tierScene(model, shown, words), inside)
  })

  it('hält das auch bei gewürfelten Modellen', () => {
    // Fester Startwert: Ein Fehlschlag lässt sich wiederholen (die Nummer des Modells steht davor).
    let seed = 7
    const random = (below: number): number => {
      seed = (seed * 48_271) % 2_147_483_647
      return seed % below
    }
    for (let round = 0; round < 150; round++) {
      const members = Array.from({ length: 2 + random(11) }, (_none, index): Element => {
        const id = `m${index}`
        const outer: Element = { id, kind: random(2) ? 'person' : 'system' }
        // Eine Komponente der gezeigten Grenze verlangt das Modell; die erste ist immer eine.
        return index ? [component(id), component(id), container(id), outer][random(4)]! : component(id)
      })
      const pick = () => members[random(members.length)]!.id
      const pairs = Array.from({ length: random(members.length + 4) }, (): [string, string] => [pick(), pick()])
      const kinds = new Map(members.map(({ id, kind }) => [id, kind]))
      try {
        expectClear(sceneOf(members, pairs), (group, box) =>
          (group === 'api' ? ['component'] : ['component', 'container']).includes(kinds.get(box)!)
        )
      } catch (error) {
        throw new Error(`Modell ${round}: ${JSON.stringify({ members: [...kinds], pairs })}`, { cause: error })
      }
    }
  })
})
