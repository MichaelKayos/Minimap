import { decisionOperators } from './decision-operators'
import * as v from 'valibot'

type Condition<N extends string, B extends string, P extends string> =
  | { fact: N; op: (typeof decisionOperators.number.operators)[number]; value: P }
  | { fact: B; op: (typeof decisionOperators.boolean.operators)[number]; value: boolean }
type Facts<N extends string, B extends string> = Readonly<Record<N, number | undefined> & Record<B, boolean>>
type Step = { id: string; matched: boolean }
type Output<R extends string> = { id: string; result: R }

function bind<N extends string, B extends string, P extends string>(
  condition: Condition<N, B, P>,
  parameters: Readonly<Record<P, number>>
) {
  const { fact, op, value } = condition
  if (op === 'is') return (facts: Facts<N, B>) => facts[fact] === value
  const right = parameters[value]
  return (facts: Facts<N, B>) => {
    const left = facts[fact]
    if (left === undefined) return false
    return op === 'lt' ? left < right : left >= right
  }
}

// Der Vertrag benennt die erlaubten Fakten, Parameter und Ergebnisse. Keine
// Nachschlagepfade oder aufrufbaren Funktionen in einer Zeile.
export function decisionTableCompiler<
  N extends string,
  B extends string,
  P extends string,
  R extends string
>(contract: {
  id: string
  version: { major: number; minor: number }
  numbers: readonly N[]
  flags: readonly B[]
  results: readonly R[]
  parameters: v.GenericSchema<Record<P, number>>
  keys: readonly P[]
}) {
  const id = v.pipe(v.string(), v.regex(/^[a-z][a-zA-Z0-9_-]{0,63}$/))
  const result = v.picklist(contract.results)
  const condition = v.union([
    v.strictObject({
      fact: v.picklist(contract.flags),
      op: v.picklist(decisionOperators.boolean.operators),
      value: v.boolean()
    }),
    v.strictObject({
      fact: v.picklist(contract.numbers),
      op: v.picklist(decisionOperators.number.operators),
      value: v.picklist(contract.keys)
    })
  ])
  const when = v.pipe(v.array(condition), v.minLength(1), v.maxLength(16))
  const rows = v.pipe(v.array(v.strictObject({ id, when, result })), v.minLength(1), v.maxLength(64))
  const schema = v.pipe(
    v.strictObject({
      id: v.literal(contract.id),
      version: v.strictObject({ major: v.literal(contract.version.major), minor: v.literal(contract.version.minor) }),
      parameters: contract.parameters,
      rows,
      fallback: v.strictObject({ id, result })
    }),
    v.check((table) => new Set([...table.rows.map((row) => row.id), table.fallback.id]).size === table.rows.length + 1)
  )
  return (input: unknown, version: number = decisionOperators.version) => {
    if (version !== decisionOperators.version) return { reason: 'invalid-definition' } as const
    const parsed = v.safeParse(schema, input)
    if (!parsed.success) return { reason: 'invalid-definition' } as const
    return { table: parsed.output, ...compileDecisionTable<N, B, P, R>(parsed.output) }
  }
}

// Das Auflösen der Parameter geschieht einmal pro Fassung. Der produktive
// Weg sammelt keine Spur. Die Vorschau verwendet denselben Durchlauf.
function compileDecisionTable<N extends string, B extends string, P extends string, R extends string>(table: {
  rows: readonly (Output<R> & { when: readonly Condition<N, B, P>[] })[]
  fallback: Output<R>
  parameters: Readonly<Record<P, number>>
}) {
  const { fallback, parameters } = table
  const rows = table.rows.map(({ id, result, when }) => ({
    id,
    result,
    tests: when.map((condition) => bind<N, B, P>(condition, parameters))
  }))
  function first(facts: Facts<N, B>, trace?: Step[]) {
    for (const row of rows) {
      const matched = row.tests.every((test) => test(facts))
      trace?.push({ id: row.id, matched })
      if (matched) return row
    }
    trace?.push({ id: fallback.id, matched: true })
    return fallback
  }
  return {
    decide: (facts: Facts<N, B>) => first(facts).result,
    explain(facts: Facts<N, B>) {
      const trace: Step[] = []
      const { id: rule, result: decision } = first(facts, trace)
      return { decision, rule, trace }
    }
  }
}
