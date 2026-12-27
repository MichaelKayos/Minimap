// Ticket 50: Layout der C4-Sichten. Feste Kastengrößen, Gruppen nach Grenze, keine Überdeckung von Kästen,
// Beschriftungen der Verbindungen und Gruppenköpfen; parallele und gegenläufige Verbindungen bekommen eigene Linien.
// Lange Namen ändern die Geometrie nicht, sie werden in der Oberfläche gekürzt und stehen ganz im Text.
import { describe, expect, it } from 'vitest'
import { layoutC4View, type C4Layout, type C4Rect } from '@src/shared/interactions/c4/layout'
import { blockedBy } from '@src/shared/interactions/c4/route'
import { readC4Model } from '@src/shared/interactions/c4/read'
import { resolveC4View } from '@src/shared/interactions/c4/resolve'
import type { C4Model } from '@src/shared/interactions/c4/model'
import { changed, exampleModel } from './c4.testutil'

const overlaps = (a: C4Rect, b: C4Rect): boolean =>
  a.x < b.x + b.width && b.x < a.x + a.width && a.y < b.y + b.height && b.y < a.y + a.height
const inside = (inner: C4Rect, outer: C4Rect): boolean =>
  inner.x >= outer.x &&
  inner.y >= outer.y &&
  inner.x + inner.width <= outer.x + outer.width &&
  inner.y + inner.height <= outer.y + outer.height

/** Abstand der Mitte einer Beschriftung zu ihrer Linie. */
function distance(edge: C4Layout['edges'][number]): number {
  const [[ax, ay], [bx, by]] = [edge.points[0]!, edge.points.at(-1)!]
  const [px, py] = [edge.label.x + edge.label.width / 2, edge.label.y + edge.label.height / 2]
  const t = Math.max(
    0,
    Math.min(1, ((px - ax) * (bx - ax) + (py - ay) * (by - ay)) / ((bx - ax) ** 2 + (by - ay) ** 2 || 1))
  )
  return Math.hypot(px - (ax + t * (bx - ax)), py - (ay + t * (by - ay)))
}

const layoutOf = (model: C4Model, viewId: string): C4Layout => layoutC4View(model, resolveC4View(model, viewId)!)

function expectReadable(layout: C4Layout): void {
  const boxes = layout.boxes
  const labels = layout.edges.map((edge) => edge.label)
  const heads = layout.groups.map((group) => group.head)
  for (const [index, box] of boxes.entries())
    for (const other of boxes.slice(index + 1)) expect(overlaps(box, other), `${box.id}/${other.id}`).toBe(false)
  for (const [index, label] of labels.entries()) {
    for (const box of boxes) expect(overlaps(label, box), `Beschriftung ${index} über ${box.id}`).toBe(false)
    for (const head of heads) expect(overlaps(label, head), `Beschriftung ${index} über Gruppenkopf`).toBe(false)
    for (const other of labels.slice(index + 1)) expect(overlaps(label, other), `Beschriftung ${index}`).toBe(false)
  }
  // Keine Linie läuft durch einen Kasten außer ihren beiden Enden.
  for (const edge of layout.edges) {
    const others = boxes.filter((box) => box.id !== edge.from && box.id !== edge.to)
    expect(blockedBy(edge.points, others), `Linie ${edge.index} durch einen Kasten`).toBe(false)
  }
  for (const rect of [...boxes, ...labels, ...layout.groups])
    expect(inside(rect, { x: 0, y: 0, width: layout.width, height: layout.height })).toBe(true)
}

/** Lange Namen und vier Verbindungen zwischen Chat und Hauptprozess, zwei davon gegenläufig. */
function crowded(): C4Model {
  const long = 'Sehr lange Beschriftung '.repeat(40).trim()
  const model = changed([
    { pointer: '/elements/4/label', value: long },
    { pointer: '/elements/5/description', value: long },
    { pointer: '/elements/5/technology', value: long },
    { pointer: '/relations/-', value: { id: 'poll', from: 'chat', to: 'main', label: long, protocol: 'IPC' } },
    {
      pointer: '/relations/-',
      value: { id: 'push', from: 'main', to: 'chat', label: 'meldet Stand', protocol: 'IPC' }
    },
    { pointer: '/relations/-', value: { id: 'echo', from: 'main', to: 'chat', label: 'bestätigt', protocol: 'IPC' } },
    { pointer: '/views/1/links/-', value: 'poll' },
    { pointer: '/views/1/links/-', value: 'push' },
    { pointer: '/views/1/links/-', value: 'echo' }
  ])
  const read = readC4Model(model)
  if ('reason' in read) throw new Error(`${read.rule} an ${read.path}`)
  return read.model
}

describe('C4-Layout', () => {
  it('legt jede der sieben Sichten lesbar und ohne Überdeckung aus', () => {
    const model = exampleModel()
    for (const view of model.views) {
      const layout = layoutOf(model, view.id)
      expect(layout.boxes.map((box) => box.id)).toEqual(view.members)
      expect(layout.edges).toHaveLength(view.links.length)
      expectReadable(layout)
      for (const edge of layout.edges) expect(distance(edge), `${view.id}/${edge.index}`).toBeLessThan(60)
    }
  })

  it('setzt jedes Element in den Kasten seiner Grenze, verschachtelte Knoten ineinander', () => {
    const model = exampleModel()
    const component = layoutOf(model, 'component')
    const group = (layout: C4Layout, id: string) => layout.groups.find((item) => item.id === id)!
    for (const id of ['route', 'answers', 'adapter'])
      expect(
        inside(
          component.boxes.find((box) => box.id === id)!,
          group(component, 'main')
        )
      ).toBe(true)
    const deployment = layoutOf(model, 'deployment')
    expect(inside(group(deployment, 'runtime'), group(deployment, 'host'))).toBe(true)
    expect(
      inside(
        deployment.boxes.find((box) => box.id === 'claude1')!,
        group(deployment, 'host')
      )
    ).toBe(true)
    expect(
      inside(
        deployment.boxes.find((box) => box.id === 'claude1')!,
        group(deployment, 'runtime')
      )
    ).toBe(false)
  })

  it('hält lange Namen und überlappende Kanten lesbar und trennt parallele Linien', () => {
    const model = crowded()
    const layout = layoutOf(model, 'container')
    expectReadable(layout)
    expect(new Set(layout.boxes.map((box) => `${box.width}x${box.height}`)).size).toBe(1)
    const between = layout.edges.filter((edge) => [edge.from, edge.to].sort().join() === 'chat,main')
    expect(between).toHaveLength(4)
    expect(new Set(between.map((edge) => JSON.stringify(edge.points))).size).toBe(4)
    // Gestapelte Beschriftungen rücken zur Seite, aber keine fällt unter die Zeichnung.
    for (const edge of layout.edges) expect(distance(edge), `Beschriftung ${edge.index}`).toBeLessThan(140)
  })

  it('führt Verbindungen, die eine Spalte überspringen, um die Kästen dazwischen herum', () => {
    const read = readC4Model(
      changed([
        {
          pointer: '/relations/-',
          value: { id: 'direct', from: 'user', to: 'cli', label: 'liest mit', protocol: 'TTY' }
        },
        { pointer: '/relations/-', value: { id: 'back', from: 'cli', to: 'user', label: 'zeigt', protocol: 'TTY' } },
        {
          pointer: '/relations/-',
          value: { id: 'far', from: 'user', to: 'service', label: 'meldet', protocol: 'HTTPS' }
        },
        { pointer: '/views/0/links/-', value: 'direct' },
        { pointer: '/views/0/links/-', value: 'back' },
        { pointer: '/views/4/links/-', value: 'direct' },
        { pointer: '/views/4/links/-', value: 'far' }
      ])
    )
    if ('reason' in read) throw new Error(`${read.rule} an ${read.path}`)
    for (const viewId of ['context', 'landscape']) {
      const layout = layoutOf(read.model, viewId)
      expectReadable(layout)
      const detours = layout.edges.filter((edge) => edge.points.length > 2)
      expect(detours.length).toBeGreaterThan(0)
      expect(new Set(detours.map((edge) => edge.points[2]![1])).size).toBe(detours.length)
    }
  })

  it('rechnet für dieselbe Sicht immer dieselbe Geometrie', () => {
    expect(layoutOf(crowded(), 'container')).toEqual(layoutOf(crowded(), 'container'))
  })
})
