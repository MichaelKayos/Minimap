import { markingGapSchema, operatorVersion } from './marking-contract'
import * as v from 'valibot'
import { markingTable } from './marking-definition'
import { decisionTableCompiler } from './decision-table'
import { createEcsRegistry } from './ecs-registry'

export const THRESHOLDS = markingTable.parameters
const version = markingTable.version
const registry = createEcsRegistry()
registry.register('studio', [
  {
    owner: 'studio',
    name: 'candidate',
    kind: 'component',
    version,
    schema: [
      { name: 'score', type: 'number' },
      { name: 'keyed', type: 'boolean' }
    ],
    inputs: [],
    outputs: [],
    capabilities: []
  },
  {
    owner: 'studio',
    name: 'assignTarget',
    kind: 'system',
    version,
    schema: Object.keys(THRESHOLDS).map((name) => ({ name, type: 'number' })),
    inputs: ['candidate'],
    outputs: ['state'],
    capabilities: []
  }
])

export const markingDefinition = registry.find(markingTable.id)
export const candidateDefinition = registry.find('studio:candidate')
const outcomes = ['attached', 'suggested', 'ambiguous', 'missing'] as const
export type MarkingDecision = (typeof outcomes)[number]
const score = markingGapSchema
const compile = decisionTableCompiler({
  id: markingTable.id,
  version,
  numbers: ['top', 'second', 'distance'] as const,
  flags: ['keyed'] as const,
  results: outcomes,
  parameters: v.strictObject({ gap: score, auto: score, suggest: score }),
  keys: ['gap', 'auto', 'suggest'] as const
})

export function markingDistance(top: number, second: number | undefined) {
  // Dieselbe Auflösung wie bei der Bewertung. 90,1 − 60,1 muss die
  // Grenze 30 genau erreichen, auch wenn die binäre Differenz kleiner ist.
  return (Math.round(top * 10) - Math.round((second ?? 0) * 10)) / 10
}

function facts(top: number, second: number | undefined, keyed: boolean) {
  return { top, second, keyed, distance: markingDistance(top, second) }
}

// Die Eingabe stammt aus der Anwendung oder der Vorschau. Die Validierung
// erzeugt eine eigene Kopie. Nur die eingebaute Tabelle ist aktivierbar.
export function compileMarking(input: unknown, operators: number = operatorVersion) {
  const plan = compile(input, operators)
  if ('reason' in plan) return { reason: 'invalid-definition' } as const
  return {
    table: plan.table,
    decide: (top: number, second: number | undefined, keyed: boolean) => plan.decide(facts(top, second, keyed)),
    explain: (top: number, second: number | undefined, keyed: boolean) => plan.explain(facts(top, second, keyed))
  }
}

function configured(gap: number) {
  const minimum = v.is(score, gap) ? gap : THRESHOLDS.gap
  const table = { ...markingTable, parameters: { ...THRESHOLDS, gap: minimum } }
  const plan = compileMarking(table)
  if ('reason' in plan)
    return {
      decide: (): MarkingDecision => 'missing',
      explain: () => ({ decision: 'missing' as const, rule: 'invalid-definition', trace: [] })
    }
  return plan
}

// Der Abstand ist die einzige in Version 1 freigegebene Änderung.
export function markingRule(gap: number) {
  return configured(gap).decide
}

export const standardMarking = markingRule(THRESHOLDS.gap)
export function markingDecision(top: number, second: number | undefined, keyed: boolean, gap: number) {
  return markingRule(gap)(top, second, keyed)
}
export function explainMarking(top: number, second: number | undefined, keyed: boolean, gap: number) {
  return configured(gap).explain(top, second, keyed)
}
