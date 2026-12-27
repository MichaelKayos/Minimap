import * as v from 'valibot'
import { expect, it } from 'vitest'
import { decisionTableCompiler } from '@src/shared/studio/decision-table'
import { decisionOperators } from '@src/shared/studio/decision-operators'
import { explainMarking } from '@src/shared/studio/marking-rule'

// Eine zweite Fachentscheidung im Test. Das Alter kommt aus dem Prüffall,
// nie aus der Systemuhr. Sie wird nicht in der Produktbibliothek installiert.
const identity = { id: 'review:age', version: { major: 1, minor: 0 } }
const compile = decisionTableCompiler({
  ...identity,
  numbers: ['hours'] as const,
  flags: ['complete'] as const,
  keys: ['maximum'] as const,
  results: ['current', 'stale', 'incomplete'] as const,
  parameters: v.strictObject({ maximum: v.pipe(v.number(), v.minValue(0)) })
})
const base = {
  ...identity,
  parameters: { maximum: 24 },
  rows: [{ id: 'fresh', when: [{ fact: 'hours', op: 'lt', value: 'maximum' }], result: 'current' }],
  fallback: { id: 'expired', result: 'stale' }
}
const added = { id: 'pending', when: [{ fact: 'complete', op: 'is', value: false }], result: 'incomplete' }

it('erweitert die zweite Regel nur durch eine Zeile und lässt die Markierungsregel unverändert', () => {
  const marking = explainMarking(95, 64, true, 30)
  const original = compile(base)
  const extended = compile({ ...base, rows: [added, ...base.rows] }, decisionOperators.version)
  if ('reason' in original || 'reason' in extended) throw Error('Definition fehlt')
  const facts = { hours: 23, complete: false }
  expect(original.decide(facts)).toBe('current')
  expect(extended.decide(facts)).toBe('incomplete')
  expect(extended.explain({ ...facts, complete: true })).toMatchObject({ decision: 'current', rule: 'fresh' })
  expect(extended.decide({ hours: 24, complete: true })).toBe('stale')
  expect(original.decide(facts)).toBe('current')
  expect(explainMarking(95, 64, true, 30)).toEqual(marking)
})
