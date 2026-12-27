// Ticket 58: Breitensuche über gerichtete Kanten. Kürzeste Distanz, jede ID einmal, endet auch bei Kreisen.
import { describe, expect, it } from 'vitest'
import { reachFrom } from '@src/shared/interactions/graph-reach'

const edges = (...pairs: [string, string][]) => pairs.map(([from, to]) => ({ from, to }))

describe('reachFrom', () => {
  it('liefert den Ausgangspunkt mit Distanz 0 und jede erreichbare ID mit der kürzesten Distanz', () => {
    const graph = edges(['a', 'b'], ['b', 'c'], ['c', 'd'], ['a', 'd'])
    expect(reachFrom('a', graph)).toEqual([
      { id: 'a', distance: 0 },
      { id: 'b', distance: 1 },
      { id: 'd', distance: 1 },
      { id: 'c', distance: 2 }
    ])
  })

  it('endet bei Kreisen und Schleifen und besucht jede ID einmal', () => {
    const graph = edges(['a', 'b'], ['b', 'a'], ['b', 'b'], ['b', 'c'])
    expect(reachFrom('a', graph)).toEqual([
      { id: 'a', distance: 0 },
      { id: 'b', distance: 1 },
      { id: 'c', distance: 2 }
    ])
  })

  it('folgt nur der Richtung der Kanten', () => {
    expect(reachFrom('b', edges(['a', 'b']))).toEqual([{ id: 'b', distance: 0 }])
  })
})
