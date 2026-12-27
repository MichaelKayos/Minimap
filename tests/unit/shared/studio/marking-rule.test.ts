import { expect, it } from 'vitest'
import { markingTable } from '@src/shared/studio/marking-definition'
import {
  compileMarking,
  explainMarking,
  markingDecision,
  markingRule,
  standardMarking,
  THRESHOLDS
} from '@src/shared/studio/marking-rule'

// Eingefrorene Vergleichsfunktion von 611dca0a0. Sie lebt ausschließlich im Test.
function before(top: number, second: number | undefined, keyed: boolean, gap: number) {
  if (top < 45) return 'missing'
  const delta = top - (second ?? 0)
  if (keyed && top >= 90 && delta >= gap) return 'attached'
  if (second !== undefined && second >= 45 && delta < gap) return 'ambiguous'
  return 'suggested'
}

it('entscheidet wie vor der Umstellung, auch an allen Schwellen und ohne zweiten Treffer', () => {
  for (const gap of [0, 1, 29, 30, 31, 32, 100]) {
    const decide = markingRule(gap)
    for (const top of [0, 44.9, 45, 46, 89, 89.9, 90, 91, 95, 100]) {
      for (const second of [undefined, 0, 44.9, 45, 64, 65, 66, top, top - gap]) {
        for (const keyed of [false, true]) expect(decide(top, second, keyed)).toBe(before(top, second, keyed, gap))
      }
    }
  }
})
it('verwendet die Standardfassung bei ungültigem Abstand und erhält die laufende Fassung', () => {
  const copy = markingRule(32)
  for (const gap of [-1, 0.5, 101, NaN, Infinity]) expect(markingDecision(95, 64, true, gap)).toBe('attached')
  expect(copy(95, 64, true)).toBe('ambiguous')
  expect(standardMarking(95, 64, true)).toBe('attached')
  expect(Object.isFrozen(THRESHOLDS)).toBe(true)
  expect(Object.isFrozen(markingTable.rows[1].when[0])).toBe(true)
})
it('beendet die Spur beim ersten Treffer, einschließlich ausdrücklichem Rückfall', () => {
  const expected = {
    decision: 'attached',
    rule: 'attached',
    trace: [
      { id: 'missing', matched: false },
      { id: 'attached', matched: true }
    ]
  }
  const trace = explainMarking(95, 64, true, 30)
  expect(trace).toEqual(expected)
  trace.trace.pop()
  expect(explainMarking(95, 64, true, 30)).toEqual(expected)
  expect(explainMarking(95, undefined, false, 30)).toEqual({
    decision: 'suggested',
    rule: 'suggested',
    trace: [
      { id: 'missing', matched: false },
      { id: 'attached', matched: false },
      { id: 'ambiguous', matched: false },
      { id: 'suggested', matched: true }
    ]
  })
})
it('ändert die Entscheidung allein durch die Reihenfolge der Daten, unabhängig von späterer Mutation', () => {
  const early = { id: 'review', when: [{ fact: 'keyed', op: 'is', value: true }], result: 'suggested' }
  const rows = [early, ...markingTable.rows]
  const table = { ...markingTable, rows }
  const first = compileMarking(table)
  rows.reverse()
  const last = compileMarking(JSON.parse(JSON.stringify(table)))
  if ('reason' in first || 'reason' in last) throw new Error('Ungültige Testtabelle')
  early.result = 'missing'
  expect(first.explain(95, 64, true)).toEqual({
    decision: 'suggested',
    rule: 'review',
    trace: [{ id: 'review', matched: true }]
  })
  expect(first.decide(95, 64, true)).toBe('suggested')
  expect(last.decide(95, 64, true)).toBe('attached')
})
it('verwirft fremde Namen, Versionswechsel, unklare Identitäten und ungültige Operatoren ohne Ausführung', () => {
  const row = markingTable.rows[0]
  const invalid = [
    { id: 'other:assignTarget' },
    { version: { major: 1, minor: 1 } },
    { parameters: { ...THRESHOLDS, gap: 101 } },
    { fallback: undefined },
    { fallback: { id: row.id, result: 'attached' } },
    { rows: [] },
    { rows: [row, row] },
    { rows: [{ ...row, result: 'unknown' }] },
    { rows: [{ ...row, when: [] }] },
    { rows: [{ ...row, run: 'grant' }] },
    ...[
      { fact: 'top', op: 'eval', value: 'auto' },
      { fact: 'top', op: 'is', value: true },
      { fact: 'other', op: 'gte', value: 'gap' },
      { fact: 'second', op: 'gte', value: 'other' }
    ].map((condition) => ({ rows: [{ ...row, when: [condition] }] }))
  ]
  for (const change of invalid)
    expect(compileMarking({ ...markingTable, ...change })).toEqual({ reason: 'invalid-definition' })
})
