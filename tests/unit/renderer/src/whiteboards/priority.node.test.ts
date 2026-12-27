import { describe, expect, it } from 'vitest'
import { arranged, EMPTY_VIEW, moved, neighbour, togglePin } from '@src/renderer/src/whiteboards/priority'

const boards = ['a', 'b', 'c', 'd'].map((id) => ({ id }))
const ids = (list: readonly { id: string }[]) => list.map((board) => board.id)

describe('arranged: angeheftete Boards vorn, je Abschnitt in gespeicherter Reihenfolge', () => {
  it('behält ohne Priorisierung die Reihenfolge der Bibliothek', () => {
    expect(arranged(boards, EMPTY_VIEW)).toEqual({ pinned: [], rest: boards })
  })

  it('stellt Angeheftete vorn und ordnet beide Abschnitte; Boards ohne Platz folgen', () => {
    const result = arranged(boards, { pinned: ['d', 'b'], order: ['d', 'c', 'b'] })
    expect([ids(result.pinned), ids(result.rest)]).toEqual([
      ['d', 'b'],
      ['c', 'a']
    ])
  })

  it('übergeht IDs ohne Board', () => {
    expect(ids(arranged(boards, { pinned: ['weg'], order: ['weg', 'c'] }).rest)).toEqual(['c', 'a', 'b', 'd'])
  })
})

describe('togglePin', () => {
  it('heftet an und löst wieder, ohne die Reihenfolge zu verlieren', () => {
    const view = { pinned: [], order: ['c', 'a'] }
    const pinned = togglePin(view, 'a')
    expect(pinned).toEqual({ pinned: ['a'], order: ['c', 'a'] })
    expect(togglePin(pinned, 'a')).toEqual(view)
  })

  it('lässt beim Schreiben IDs weg, die es im Bereich nicht mehr gibt', () => {
    const known = new Set(['a', 'b'])
    expect(togglePin({ pinned: ['alt'], order: ['alt', 'b'] }, 'a', known)).toEqual({ pinned: ['a'], order: ['b'] })
  })
})

describe('moved: Umordnen innerhalb eines Abschnitts', () => {
  it('setzt ein Board an den Platz des Ziels, nach vorn wie nach hinten', () => {
    expect(moved(boards, EMPTY_VIEW, { id: 'd', target: 'b' })?.order).toEqual(['a', 'd', 'b', 'c'])
    expect(moved(boards, EMPTY_VIEW, { id: 'a', target: 'c' })?.order).toEqual(['b', 'c', 'a', 'd'])
  })

  it('ordnet Angeheftete untereinander und weist ein Ziel im anderen Abschnitt ab', () => {
    const view = { pinned: ['c', 'd'], order: [] }
    expect(moved(boards, view, { id: 'd', target: 'c' })).toEqual({ pinned: ['c', 'd'], order: ['d', 'c', 'a', 'b'] })
    expect(moved(boards, view, { id: 'd', target: 'a' })).toBeUndefined()
    expect(moved(boards, view, { id: 'a', target: 'a' })).toBeUndefined()
  })

  it('rechnet mit allen Boards der Ansicht und behält gespeicherte IDs außerhalb', () => {
    // Die Suche zeigt nur b und d; a, c und das archivierte x behalten ihren Platz.
    const view = { pinned: [], order: ['x', 'a', 'b', 'c', 'd'] }
    expect(moved(boards, view, { id: 'd', target: 'b' })?.order).toEqual(['a', 'd', 'b', 'c', 'x'])
    expect(moved(boards, view, { id: 'd', target: 'b' }, new Set(['a', 'b', 'c', 'd']))?.order).toEqual([
      'a',
      'd',
      'b',
      'c'
    ])
  })
})

describe('neighbour: Tastatur und Menü erreichen dieselbe Reihenfolge wie das Ziehen', () => {
  it('nennt den Nachbarn im selben Abschnitt, am Rand keinen', () => {
    const view = { pinned: ['b'], order: [] }
    expect(neighbour(boards, view, 'c', -1)).toBe('a')
    expect(neighbour(boards, view, 'a', -1)).toBeUndefined()
    expect(neighbour(boards, view, 'b', 1)).toBeUndefined()
    expect(neighbour(boards, view, 'd', 1)).toBeUndefined()
  })

  it('führt mit moved zum selben Ergebnis wie das Ziehen auf den Nachbarn', () => {
    const target = neighbour(boards, EMPTY_VIEW, 'c', -1)!
    expect(moved(boards, EMPTY_VIEW, { id: 'c', target })?.order).toEqual(['a', 'c', 'b', 'd'])
  })
})
