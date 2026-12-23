import * as v from 'valibot'
import { markingGapSchema, operatorVersion, validMarkingScore } from './marking-contract'
import { markingTable } from './marking-definition'
import { compileMarking } from './marking-rule'

const score = v.custom<number>(validMarkingScore)
const factsSchema = v.pipe(
  v.strictObject({
    top: score,
    second: v.nullable(score),
    keyed: v.boolean()
  }),
  v.check(({ top, second }) => second === null || second <= top)
)

// Die vollständige Tabelle enthält bereits alle wirksamen Parameter. Ein
// fehlender zweiter Kandidat ist ein ausdrückliches null, kein Standardwert.
const recording = v.pipe(
  v.string(),
  v.maxLength(65_536),
  v.parseJson(),
  v.strictObject({
    format: v.literal(1),
    operators: v.literal(operatorVersion),
    definition: v.unknown(),
    facts: factsSchema,
    expected: v.strictObject({ rule: v.string(), decision: v.string() })
  })
)
const invalid = { reason: 'invalid' } as const

/** Diese Schnittstelle nimmt nur die Eingabefelder der Probe entgegen. Weder
 * Projektinhalt noch frei eingefügte Definitionen gelangen in den Export. */
export function recordMarking(inputs: readonly [number, number | undefined, boolean], gap: number) {
  const [top, second, keyed] = inputs
  const facts = { top, second: second === undefined ? null : second, keyed }
  if (!v.is(factsSchema, facts) || !v.is(markingGapSchema, gap)) return invalid
  const definition = { ...markingTable, parameters: { ...markingTable.parameters, gap } }
  const plan = compileMarking(definition)
  if ('reason' in plan) return invalid
  const { rule, decision } = plan.explain(top, second, keyed)
  return {
    value: JSON.stringify({ format: 1, operators: operatorVersion, definition, facts, expected: { rule, decision } })
  }
}

/** Keine erneute Messung, keine Übernahme als aktive Regel. Der gemeinsame
 * Compiler validiert auch die gespeicherte Definition und ihre Version. */
export function replayMarking(text: string) {
  const parsed = v.safeParse(recording, text)
  if (!parsed.success) return invalid
  const { definition, facts, expected, operators } = parsed.output
  const plan = compileMarking(definition, operators)
  if ('reason' in plan) return invalid
  const { top, second, keyed } = facts
  const result = plan.explain(top, second ?? undefined, keyed)
  if (result.rule !== expected.rule || result.decision !== expected.decision) return { reason: 'mismatch' } as const
  return { value: { ...result, facts, gap: plan.table.parameters.gap } }
}
