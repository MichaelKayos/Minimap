import * as v from 'valibot'
import { FULL_HASH, type HistoryCommit } from './history'
import { isSafeRefName } from './ref-name'
export const steps = ['pick', 'reword', 'edit', 'squash', 'fixup', 'drop'] as const
const hash = v.pipe(v.string(), v.regex(FULL_HASH))
const message = v.pipe(
  v.string(),
  v.maxLength(8192),
  v.check((value) => !value.includes('\0'))
)
const row = v.strictObject({ hash, step: v.picklist(steps), message })
export type RebaseRow = v.InferOutput<typeof row>
export const maxPlan = 50
export const rebaseEdit = v.variant('mode', [
  v.strictObject({
    mode: v.literal('plan'),
    head: hash,
    branch: v.pipe(v.string(), v.check(isSafeRefName)),
    base: hash,
    rows: v.pipe(v.array(row), v.minLength(1), v.maxLength(maxPlan))
  }),
  v.strictObject({ mode: v.literal('split'), head: hash }),
  v.strictObject({
    mode: v.literal('part'),
    head: hash,
    message: v.pipe(message, v.trim(), v.nonEmpty()),
    stamp: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/))
  })
])
export type RebaseEdit = v.InferOutput<typeof rebaseEdit>
export type RebasePlan = Extract<RebaseEdit, { mode: 'plan' }>
export function validOrder(rows: readonly RebaseRow[]) {
  const first = rows.find((row) => row.step !== 'drop')
  if (!first || first.step === 'squash' || first.step === 'fixup') return false
  const renamed = rows.filter((row) => row.step === 'reword')
  if (renamed.length > 1) return false
  if (renamed.length && (!renamed[0]?.message.trim() || rows.some((item) => item.step === 'squash'))) return false
  return rows.length <= maxPlan && new Set(rows.map((item) => item.hash)).size === rows.length
}
/** Nur eine lückenlose Folge ab HEAD, nie eine vom Renderer erfundene Commitliste. */
export function matchesPlan(plan: RebasePlan, history: HistoryCommit[]) {
  if (!validOrder(plan.rows) || history.length !== plan.rows.length || history[0]?.hash !== plan.head) return false
  const chosen = new Set(plan.rows.map((item) => item.hash))
  return history.every(
    (item, i) =>
      chosen.has(item.hash) && item.parents.length === 1 && item.parents[0] === (history[i + 1]?.hash ?? plan.base)
  )
}
