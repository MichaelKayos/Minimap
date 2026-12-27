import * as v from 'valibot'
import { prompt } from '../contract/values'
import { identifier } from './native-values'

export const maxPlanSteps = 24
export const maxStepLength = 1000
export const planAction = v.picklist(['draft', 'implement'])
export type PlanAction = v.InferOutput<typeof planAction>
const step = v.strictObject({ text: v.pipe(v.string(), v.maxLength(maxStepLength)), done: v.boolean() })
export const nativePlan = v.strictObject({
  commandId: identifier,
  goal: prompt,
  phase: v.picklist([
    'drafting',
    'review',
    'partial',
    'implementing',
    'reported',
    'interrupted',
    'failed',
    'incomplete',
    'unconfirmed'
  ]),
  steps: v.pipe(v.array(step), v.maxLength(maxPlanSteps))
})
export type NativePlan = v.InferOutput<typeof nativePlan>
export function planRunning(plan?: NativePlan) {
  return plan?.phase === 'drafting' || plan?.phase === 'implementing'
}

export function remainingSteps(plan: NativePlan) {
  return plan.steps.flatMap((step, i) => (step.done ? [] : [i + 1 + '. ' + step.text.trim()])).join('\n')
}

export function validSteps(plan: NativePlan) {
  return (
    plan.steps.some((step) => !step.done) && plan.steps.every((step) => step.text.trim() && !/[\r\n]/.test(step.text))
  )
}
