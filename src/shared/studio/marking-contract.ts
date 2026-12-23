import * as v from 'valibot'
import { decisionOperators } from './decision-operators'

export const operatorVersion = decisionOperators.version
const score = { type: decisionOperators.number.control, min: 0, max: 100, step: 0.1 } as const
const parameter = { ...score, step: 1 } as const
export const markingFields = {
  top: score,
  second: score,
  keyed: { type: decisionOperators.boolean.control },
  gap: parameter
} as const
export const markingGapSchema = v.pipe(
  v.number(),
  v.safeInteger(),
  v.minValue(parameter.min),
  v.maxValue(parameter.max)
)

// Genau die von reanchor gelieferten Zehntelpunkte sind darstellbar.
export function validMarkingScore(n: unknown): n is number {
  return typeof n === 'number' && n >= score.min && n <= score.max && Number.isInteger(n * (1 / score.step))
}

export function validMarkingGap(value: unknown): value is number {
  return v.is(markingGapSchema, value)
}

// Die Felder werden vor dem Aufbau einer Vorschau geprüft. Ein fehlender
// zweiter Kandidat unterscheidet sich von einem leeren Eingabefeld.
export function markingInputError(top: unknown, second: unknown, keyed: unknown, gap: unknown) {
  if (!validMarkingGap(gap)) return 'gap'
  if (typeof keyed !== 'boolean') return 'keyed'
  if (!validMarkingScore(top)) return 'top'
  if (second !== undefined && (!validMarkingScore(second) || second > top)) return 'second'
  return undefined
}
