import type { InferOutput } from 'valibot'
import type { conversation, NativeDraft } from '../../../shared/contract/native'
import {
  maxPlanSteps,
  maxStepLength,
  planRunning,
  remainingSteps,
  validSteps,
  type NativePlan
} from '../../../shared/sessions/native-plan'
import type { NativeEvent } from '../../../shared/sessions/native-session'
import { permittedNativeProfiles, type NativeCapabilities } from '../../../shared/sessions/native-provider'
import type { Draft, capture } from './native-queue'

type Step = NativePlan['steps'][number]
type Turn = InferOutput<typeof conversation>['history'][number]
type Settings = NativeDraft['options']

export function canImplement(plan: NativePlan, options: Settings | undefined, data: NativeCapabilities | undefined) {
  if (!data || options?.profile !== 'approval' || planRunning(plan) || !validSteps(plan)) return false
  return (
    permittedNativeProfiles(data).includes('approval') &&
    (!options.shell || data.features['command-approval'] === 'confirmed')
  )
}

export function beginPlan(
  draft: Draft,
  message: ReturnType<typeof capture>,
  commandId: string,
  implement: boolean,
  capabilities?: NativeCapabilities
) {
  const plan = draft.plan
  if (implement) {
    if (!plan || !canImplement(plan, draft.options, capabilities)) return false
    message.text = remainingSteps(plan)
    message.planAction = 'implement'
    message.attachments = []
    message.quote = ''
    message.references = []
    plan.commandId = commandId
    plan.phase = 'implementing'
  } else {
    if (plan || !draft.planning || !capabilities || !permittedNativeProfiles(capabilities).includes('read-only'))
      return false
    message.planAction = 'draft'
    message.options = { profile: 'read-only', model: message.options.model, effort: message.options.effort }
    draft.plan = { commandId, goal: message.text, steps: [], phase: 'drafting' }
  }
  draft.planning = false
  return true
}

export function rejectPlan(plan: NativePlan | undefined, commandId: string) {
  if (plan?.commandId === commandId && planRunning(plan)) plan.phase = 'unconfirmed'
}

export function setPlanStep(plan: NativePlan, index: number, step: Step) {
  if (planRunning(plan) || index > plan.steps.length || index >= maxPlanSteps) return
  plan.steps[index] = step
  if (plan.phase === 'reported') plan.phase = 'review'
}

export function editSteps(steps: Step[], index: number, direction: -1 | 0 | 1) {
  const current = steps[index]
  if (!current) return
  if (!direction) {
    steps.splice(index, 1)
    return
  }
  const target = index + direction
  if (!steps[target]) return
  steps.splice(index, 1)
  steps.splice(target, 0, current)
}

function plannedStep(line: string) {
  const text = /^\s*(?:[-*+]\s+\[[ xX]\]|\d+[.)])\s+(.+)$/.exec(line)?.[1]?.trim()
  if (text) return { text, done: false }
}

function finish(plan: NativePlan, partial: boolean) {
  if (plan.phase === 'drafting') {
    plan.phase = partial ? 'partial' : plan.steps.length ? 'review' : 'incomplete'
    return
  }
  plan.phase = plan.steps.every((step) => step.done) ? 'reported' : 'incomplete'
}

function onLine(plan: NativePlan, line: string, steps: Step[]) {
  if (plan.phase === 'drafting') {
    const step = plannedStep(line)
    if (!step) return
    if (step.text.length > maxStepLength || steps.length >= maxPlanSteps) return 'partial'
    steps.push(step)
    return
  }
  const number = /^\s*[-*]\s+\[[xX]\]\s+(\d{1,2})\s*$/.exec(line)?.[1]
  const step = steps[Number(number) - 1]
  if (step) step.done = true
}

// Fortschritt stammt nur aus der Antwort auf die ausdrücklich gesendete Plan-ID.
// Werkzeugausgaben, Nutzereingaben und spätere Aufträge können keine Schritte abhaken.
export function planMonitor(draft: Draft) {
  let run: string | undefined
  let rest = ''
  let code = false
  let partial = false
  let generated: Step[] = []
  function line(plan: NativePlan, value: string) {
    if (/^\s*(?:```|~~~)/.test(value)) code = !code
    else if (!code && onLine(plan, value, plan.phase === 'drafting' ? generated : plan.steps) === 'partial')
      partial = true
  }
  function append(event: NativeEvent) {
    const plan = draft.plan
    if (!plan || !planRunning(plan) || !run) return
    if ('runId' in event && event.runId !== run) return
    if (event.kind === 'text-delta') {
      const lines = (rest + event.text).split('\n')
      rest = (lines.pop() ?? '').slice(0, maxStepLength + 50)
      for (const value of lines) line(plan, value)
      return
    }
    if (!['completed', 'interrupted', 'failed', 'connection-lost', 'closed'].includes(event.kind)) return
    if (rest) line(plan, rest)
    if (plan.phase === 'drafting') plan.steps = generated
    if (event.kind === 'completed') finish(plan, partial)
    else if (event.kind === 'interrupted' || event.kind === 'failed') plan.phase = event.kind
    else plan.phase = 'unconfirmed'
    run = undefined
  }
  function reset(history: Turn[]) {
    run = undefined
    const plan = draft.plan
    if (!plan || !planRunning(plan)) return
    const turn = history.find((turn) => turn.commandId === plan.commandId)
    if (!turn) {
      plan.phase = 'unconfirmed'
      return
    }
    run = turn.events.find((event) => event.kind === 'started')?.runId
    if (!run) {
      plan.phase = 'unconfirmed'
      return
    }
    rest = ''
    code = false
    partial = false
    generated = []
    for (const event of turn.events) append(event)
  }
  return { append, reset }
}
