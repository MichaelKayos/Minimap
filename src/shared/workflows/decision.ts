import * as v from 'valibot'
import { sessionIdSchema } from '../brands'
import type { WorkflowNode } from './model'
import type { WorkflowRun } from './journal'
import { promptCompletion, taskSettingsSchema, validFieldValue, type WorkflowField } from './settings'

/** So lang darf ein Grund sein, der im Journal bleibt. */
export const MAX_EVIDENCE = 8192

export type DecisionReceipt = 'done' | 'refused' | 'uncertain'

const text = v.pipe(v.string(), v.trim(), v.nonEmpty())
const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const question = v.pipe(
  v.string(),
  v.parseJson(),
  v.strictObject({
    runId: text,
    revision: count,
    invocationId: count,
    nodeId: text,
    sessionId: v.optional(sessionIdSchema)
  })
)
const answer = v.pipe(
  v.string(),
  v.parseJson(),
  v.strictObject({
    questionId: text,
    choice: v.picklist(['accept', 'reject', 'revise']),
    targetId: v.optional(text),
    evidence: v.pipe(text, v.maxLength(MAX_EVIDENCE)),
    values: v.record(text, v.union([v.string(), v.boolean(), v.pipe(v.number(), v.finite())]))
  })
)

export function readDecisionId(id: string) {
  const parsed = v.safeParse(question, id)
  return parsed.success ? parsed.output : undefined
}

/** Der Grund einer Antwort, getrennt von den Werten für die Ablaufsteuerung. */
export function decisionEvidence(raw: string) {
  const parsed = v.safeParse(answer, raw)
  return parsed.success ? parsed.output.evidence : undefined
}

export function decisionFields(node: WorkflowNode) {
  const parsed = v.safeParse(taskSettingsSchema, node.settings ?? {})
  if (!parsed.success) return undefined
  const fields = new Map<string, WorkflowField>()
  for (const field of [...(parsed.output.humanFields ?? []), ...parsed.output.outputs]) {
    const previous = fields.get(field.name)
    if (previous && previous.type !== field.type) return undefined
    if (field['secret'] || field['sensitive'] || field['secretRef']) return undefined
    fields.set(field.name, { ...field, required: previous?.required || field.required })
  }
  return [...fields.values()]
}

export function revisionChoices(run: WorkflowRun, node: WorkflowNode) {
  const state = run.checkpoints.at(-1)?.state
  if (!state || state.tokens.length !== 1 || state.pending.length !== 1) return []
  const completed = new Set(state.completed)
  return run.definition.nodes.filter((n) => completed.has(n.id) && n.parentId === node.parentId)
}

/** Nur erklärte Werte erreichen die Ablaufsteuerung. Den Grund liest `decisionEvidence` fürs Journal. */
export function readDecision(run: WorkflowRun, node: WorkflowNode, questionId: string, raw: string) {
  const parsed = v.safeParse(answer, raw)
  if (!parsed.success || parsed.output.questionId !== questionId) return undefined
  const response = parsed.output
  if (response.choice === 'reject') return { kind: 'reject' } as const
  if (response.choice === 'revise') {
    const target = revisionChoices(run, node).find((n) => n.id === response.targetId)
    return target ? ({ kind: 'revise', targetId: target.id, safeToRepeat: true } as const) : undefined
  }
  // Auch ein Schritt mit geprüften Bedingungen: Ein Mensch schließt ihn ab, wenn er ihn braucht (workflows/73).
  if (node.kind === 'prompt' && !promptCompletion(node.settings?.['completion'])) return undefined
  const fields = decisionFields(node)
  if (!fields) return undefined
  const names = new Set(fields.map((f) => f.name))
  if (Object.keys(response.values).some((key) => !names.has(key))) return undefined
  for (const field of fields) {
    const value = response.values[field.name]
    if (value === undefined ? !field.required : validFieldValue(field.type, value)) continue
    return undefined
  }
  return { kind: 'complete', outputs: response.values } as const
}
