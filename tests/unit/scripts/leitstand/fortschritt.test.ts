// Woher die Zahlen eines Strangs kommen: aus `lauf.json`, aus der Datei seines Fachbereichs oder gezählt aus Tickets.
import { describe, expect, it } from 'vitest'
import { overview } from '@scripts/leitstand/rechnen.ts'
import { file, NOW, runOf, updated } from './leitstand.testutil.ts'

const RUN = { title: 'Kasse', summary: { updated } }

describe('Fortschritt aus der Datei des Fachbereichs', () => {
  const strands = [
    {
      id: 'bau',
      title: 'Bau',
      milestones: [
        { title: 'Eins', total: 17, built: 3, delivered: 1 },
        { title: 'Zwei', total: 5, built: 4 }
      ]
    }
  ]
  const see = (progress: object, id = 'bau') =>
    overview(runOf({ ...RUN, strands }), [file(id, { progress })], { now: NOW })

  it('geht den Zahlen in lauf.json vor, Meilenstein für Meilenstein', () => {
    const { progress } = see({ M1: { built: 17, proven: 2 }, M2: { built: 0, proven: 0 } })
    expect(progress.strands[0]?.milestones).toMatchObject([
      { built: 17, proven: 2, delivered: 1 },
      { built: 0, proven: 0 }
    ])
  })

  it('trifft auch allein den richtigen Meilenstein und meldet einen, den es nicht gibt', () => {
    const { progress, warnings } = see({ M2: { built: 5 }, M9: { built: 1 } })
    expect(progress.strands[0]?.milestones.map(({ built }) => built)).toEqual([3, 5])
    expect(warnings).toEqual(['bau: Fortschritt „M9“ passt zu keinem Meilenstein'])
  })

  it('weicht den Zahlen, die aus Tickets gezählt sind', () => {
    const milestones = [{ title: 'Eins', tickets: ['k/1', 'k/2'], total: 2, built: 1 }]
    const run = { ...RUN, strands: [{ id: 'bau', title: 'Bau', milestones }] }
    const files = [file('bau', { progress: { M1: { built: 2, proven: 1 } } })]
    expect(overview(runOf(run), files, { now: NOW }).progress).toMatchObject({ built: 1, proven: 1 })
  })

  it('gilt nur für den Strang mit der Kennung des Fachbereichs', () => {
    expect(see({ M1: { built: 17 } }, 'review').progress.built).toBe(7)
  })
})
