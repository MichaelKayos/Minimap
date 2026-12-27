import { describe, expect, it } from 'vitest'
import { edgePath, graphLayout, LANE_TONES } from '@src/renderer/src/git-bar/history-graph'
import { historyRows, isExpanded, mergedCount } from '@src/renderer/src/git-bar/history-rows'
import type { HistoryCommit, LineCommit } from '@src/shared/git/history'

const hash = (name: string) => name.padEnd(40, '0')
const commit = (name: string, parents: string[]): HistoryCommit => ({
  hash: hash(name),
  parents: parents.map(hash),
  author: 'Ada',
  time: 0,
  subject: name,
  refs: []
})
const line = (name: string, parents: string[], merged: LineCommit['merged'] = null): LineCommit => ({
  ...commit(name, parents),
  merged
})

/**
 * a ← m1 (Merge von b2) ← c ← m2 (Merge von e, 40 Commits) ← d; b2 ← b1 ← a.
 * Die Linie, neueste zuerst: d, m2, c, m1, a.
 */
const history: LineCommit[] = [
  line('d', ['m2']),
  line('m2', ['c', 'e'], { commits: [commit('e', ['x'])], count: 40 }),
  line('c', ['m1']),
  line('m1', ['a', 'b2'], { commits: [commit('b2', ['b1']), commit('b1', ['a'])], count: 2 }),
  line('a', [])
]
const subjects = (firstParent: boolean, flipped: string[] = []) =>
  historyRows(history, firstParent, new Set(flipped.map(hash))).map(({ commit: one }) => one.subject)

describe('Zeilen des Verlaufs (git/06, G4)', () => {
  it('zeigt standardmäßig alle Merges aufgeklappt, ihre Commits unter dem Merge', () => {
    expect(subjects(false)).toEqual(['d', 'm2', 'e', 'c', 'm1', 'b2', 'b1', 'a'])
  })

  it('„Nur Branch-Linie“ zeigt nur die ersten Eltern', () => {
    expect(subjects(true)).toEqual(['d', 'm2', 'c', 'm1', 'a'])
  })

  it('„+n“ klappt einen Merge in beiden Ansichten einzeln um', () => {
    expect(subjects(true, ['m1'])).toEqual(['d', 'm2', 'c', 'm1', 'b2', 'b1', 'a'])
    expect(subjects(false, ['m1'])).toEqual(['d', 'm2', 'e', 'c', 'm1', 'a'])
    expect(isExpanded(hash('m1'), true, new Set([hash('m1')]))).toBe(true)
  })

  it('nennt nach einer gekürzten Seitenlinie, wie viele fehlen, und am Knopf die Zahl aller', () => {
    const rows = historyRows(history, false, new Set())
    expect(rows.find(({ commit: one }) => one.subject === 'e')?.more).toBe(39)
    expect(rows.find(({ commit: one }) => one.subject === 'b1')?.more).toBe(0)
    expect(mergedCount(history[1]!)).toBe(40)
    expect(mergedCount(history[0]!)).toBe(0)
    expect(mergedCount(line('z', ['a', 'b'], { commits: [commit('b', [])], count: null }))).toBe(1)
  })

  it('zeigt einen Commit, der schon auf der Linie steht, nicht noch einmal', () => {
    const merged = [line('m', ['a', 'b'], { commits: [commit('b', ['a']), commit('a', [])], count: 2 }), line('a', [])]
    expect(historyRows(merged, false, new Set()).map(({ commit: one }) => one.subject)).toEqual(['m', 'b', 'a'])
  })
})

describe('Spuren des Graphen (git/06, G5)', () => {
  const rows = historyRows(history, false, new Set())
  const layout = graphLayout(rows)
  const laneOf = (name: string) => layout.nodes[rows.findIndex(({ commit: one }) => one.subject === name)]!.lane

  it('die Linie des Branches auf Spur 0, jede Seitenlinie daneben', () => {
    expect(['d', 'm2', 'c', 'm1', 'a'].map(laneOf)).toEqual([0, 0, 0, 0, 0])
    expect(['e', 'b2', 'b1'].map(laneOf)).toEqual([1, 1, 1])
    expect(layout.nodes.filter(({ merge }) => merge).map(({ row }) => rows[row]!.commit.subject)).toEqual(['m2', 'm1'])
  })

  it('eine Seitenlinie, die nicht auf die nächste Zeile der Linie führt, endet offen', () => {
    const e = rows.findIndex(({ commit: one }) => one.subject === 'e')
    expect(layout.edges.filter(({ from }) => from === e)).toEqual([{ from: e, fromLane: 1, lane: 1, to: null }])
    const b1 = rows.findIndex(({ commit: one }) => one.subject === 'b1')
    const a = rows.findIndex(({ commit: one }) => one.subject === 'a')
    expect(layout.edges.filter(({ from }) => from === b1)).toEqual([{ from: b1, fromLane: 1, lane: 0, to: a }])
  })

  it('jede Seitenlinie in einem eigenen Stufenton, die Linie des Branches ohne', () => {
    expect(
      layout.tone(
        rows.findIndex(({ commit: one }) => one.subject === 'e'),
        1
      )
    ).toBe(LANE_TONES[0])
    expect(
      layout.tone(
        rows.findIndex(({ commit: one }) => one.subject === 'b2'),
        1
      )
    ).toBe(LANE_TONES[1])
    expect(layout.tone(0, 0)).toBeNull()
    expect(layout.tone(0, 1)).toBeNull()
  })

  it('die Breite gilt je Block; ohne Seitenlinie eine Spur', () => {
    expect(layout.widths).toEqual([1, 2, 2, 1, 2, 2, 2, 1])
    expect(graphLayout(historyRows(history, true, new Set())).widths).toEqual([1, 1, 1, 1, 1])
  })

  it('zeichnet Kanten nach den gemessenen Zeilen, offene Enden der Linie bis unten', () => {
    const ys = rows.map((_row, at) => 15 + at * 30)
    expect(edgePath({ from: 0, fromLane: 0, lane: 0, to: 1 }, layout.nodes, ys, 300, true)).toBe('M11 15 V45')
    expect(edgePath({ from: 7, fromLane: 0, lane: 0, to: null }, layout.nodes, ys, 300, true)).toBe('M11 225 V300')
    expect(edgePath({ from: 2, fromLane: 1, lane: 1, to: null }, layout.nodes, ys, 300, false)).toBe('M23 75 V93')
    expect(edgePath({ from: 1, fromLane: 0, lane: 1, to: 2 }, layout.nodes, ys, 300, true)).toBe(
      'M11 45 C11 56 23 50 23 61 V75'
    )
  })
})
