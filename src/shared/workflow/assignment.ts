import * as v from 'valibot'
import { checkPlan, planLine } from './check-plan'

const source = v.object({ path: v.string(), hash: v.nullable(v.string()), text: v.nullable(v.string()) })
export const assignment = v.object({
  format: v.literal(1),
  startedAt: v.number(),
  path: v.string(),
  hash: v.string(),
  commit: v.nullable(v.string()),
  title: v.string(),
  description: v.string(),
  criteria: v.array(v.string()),
  plans: v.optional(v.array(v.nullable(checkPlan))),
  sections: v.array(v.object({ heading: v.string(), body: v.string() })),
  sources: v.array(source)
})
export type Assignment = v.InferOutput<typeof assignment>

interface Difference {
  field: string
  kind: 'added' | 'removed' | 'changed' | 'ambiguous'
  before?: string
  after?: string
}

function change(field: string, before?: string, after?: string): Difference[] {
  if (before === after) return []
  if (before === undefined) return [{ kind: 'added', field, after: after! }]
  if (after === undefined) return [{ kind: 'removed', field, before }]
  return [{ kind: 'changed', field, before, after }]
}

type Pair = [string, string | null]
function comparePairs(field: string, left: Pair[], right: Pair[]): Difference[] {
  const old = new Map(left)
  const next = new Map(right)
  const repeated = new Set<string>()
  for (const list of [left, right]) {
    const seen = new Set<string>()
    for (const [key] of list) {
      if (seen.has(key)) repeated.add(key)
      seen.add(key)
    }
  }
  return [...new Set([...old.keys(), ...next.keys()])].flatMap((key): Difference[] => {
    const name = field + '/' + key
    const before = old.get(key)
    const after = next.get(key)
    if (repeated.has(key) || before === null || after === null) return [{ field: name, kind: 'ambiguous' }]
    return change(name, before, after)
  })
}

function criteria(left: string[], right: string[]): Difference[] {
  const pairs = (labels: string[]): Pair[] => labels.map((label) => [label, label])
  const changes = comparePairs('criteria', pairs(left), pairs(right))
  const removed = changes.filter((item) => item.kind === 'removed')
  const added = changes.filter((item) => item.kind === 'added')
  if (!removed.length || !added.length) return changes
  // Nur eine einzelne Ersetzung zwischen denselben Nachbarn ist eindeutig.
  const index = left.findIndex((label) => label === removed[0]?.before)
  if (
    changes.length === 2 &&
    right[index] === added[0]?.after &&
    left.every((item, i) => i === index || item === right[i])
  )
    return change('criteria/' + index, left[index], right[index])
  return [...changes, { field: 'criteria', kind: 'ambiguous' }]
}

/** Haken, Belege und Session-Verknüpfungen ändern den vereinbarten Auftrag nicht. */
export function compareAssignment(before: Assignment, after: Assignment): Difference[] {
  const plans = (value: Assignment): Pair[] =>
    value.criteria.flatMap((label, index): Pair[] => {
      const plan = value.plans?.[index]
      return plan ? [[label, planLine(plan)]] : []
    })
  const sections = (value: Assignment): Pair[] => value.sections.map(({ heading, body }) => [heading, body])
  const sources = (value: Assignment): Pair[] => value.sources.map(({ path, hash }) => [path, hash])
  return [
    ...change('title', before.title, after.title),
    ...change('description', before.description, after.description),
    ...criteria(before.criteria, after.criteria),
    ...comparePairs('plan', plans(before), plans(after)),
    ...comparePairs('section', sections(before), sections(after)),
    ...comparePairs('source', sources(before), sources(after))
  ]
}
