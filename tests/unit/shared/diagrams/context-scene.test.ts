// Das Layout des Systemkontexts: Mit einem, sieben und vielen Nachbarn läuft keine Linie durch einen Kasten oder eine
// fremde Beschriftung, und nichts ragt aus der Zeichnung.
import { describe, expect, it } from 'vitest'
import type { Scene } from '@src/shared/diagrams/scene'
import { contextScene } from '@src/shared/diagrams/types/c4/context-scene'
import { DIAGRAM_WORDS } from '@src/shared/diagrams/words'
import { readC4Model } from '@src/shared/interactions/c4/read'
import { resolveC4View } from '@src/shared/interactions/c4/resolve'
import { blockedBy, overlaps } from '@src/shared/interactions/c4/route'

/** `persons` und `systems` um ein System; jedes zweite System ruft es auch auf. */
function sceneOf(
  persons: number,
  systems: number,
  between: [string, string][] = [],
  label = 'liest und schreibt'
): Scene {
  const ids = (name: string, count: number) => Array.from({ length: count }, (_none, index) => `${name}${index}`)
  const people = ids('p', persons)
  const others = ids('s', systems)
  const pairs = [
    ...people.map((id) => [id, 'it']),
    ...others.flatMap((id, index) =>
      index % 2
        ? [
            ['it', id],
            [id, 'it']
          ]
        : [['it', id]]
    ),
    ...between
  ]
  const members = ['it', ...people, ...others]
  const relations = pairs.map(([from, to], index) => ({ id: `r${index}`, from, to, label, protocol: 'HTTPS' }))
  const read = readC4Model({
    title: 'T',
    revision: 'r1',
    elements: members.map((id) => ({
      id,
      label: `${id} ${label}`,
      kind: id.startsWith('p') ? 'person' : 'system',
      description: label
    })),
    relations,
    views: [{ id: 'v', kind: 'context', title: 'T', scope: 'it', members, links: relations.map(({ id }) => id) }]
  })
  if ('reason' in read) throw new Error(`${read.rule} an ${read.path}`)
  const shown = resolveC4View(read.model, 'v')!
  return contextScene(shown, shown.scope!, DIAGRAM_WORDS.de.picture)
}

function expectClear({ boxes, lines, width, height }: Scene, links: number): void {
  expect(lines).toHaveLength(links)
  const areas = lines.map(({ label }) => label.area)
  for (const [index, box] of boxes.entries())
    for (const other of [...boxes.slice(index + 1), ...areas]) expect(overlaps(box, other), box.id).toBe(false)
  for (const [index, line] of lines.entries()) {
    const others = boxes.filter(({ id }) => id !== line.from && id !== line.to)
    expect(blockedBy(line.points, others), `${line.from}-${line.to}`).toBe(false)
    for (const area of areas.slice(index + 1)) expect(overlaps(areas[index]!, area)).toBe(false)
  }
  for (const rect of [...boxes, ...areas]) {
    expect(Math.min(rect.x, rect.y)).toBeGreaterThanOrEqual(0)
    expect(rect.x + rect.width).toBeLessThanOrEqual(width)
    expect(rect.y + rect.height).toBeLessThanOrEqual(height)
  }
}

describe('Layout des Systemkontexts', () => {
  it.each([
    [0, 1, 1],
    [1, 6, 10],
    [3, 15, 25]
  ])('%i Personen und %i Systeme', (persons, systems, links) => {
    expectClear(sceneOf(persons, systems), links)
  })

  it('führt Verbindungen der Nachbarn untereinander außen herum', () => {
    expectClear(
      sceneOf(1, 4, [
        ['s0', 's1'],
        ['s0', 's3'],
        ['p0', 's2']
      ]),
      10
    )
  })

  it('hält lange Namen im Kasten', () => {
    const scene = sceneOf(1, 4, [], 'Sehr lange Beschriftung '.repeat(20).trim())
    expectClear(scene, 7)
    for (const { label, body } of scene.boxes) expect([label.length, body.length]).toEqual([2, 3])
  })
})
