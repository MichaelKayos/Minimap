import * as v from 'valibot'
import type { AbsolutePath, SessionId } from '../../../shared/brands'
import { efforts, models } from '../../../shared/new-session'
import { templateReferences } from '../../../shared/workflows/bindings'
import { readDecision, readDecisionId } from '../../../shared/workflows/decision'
import { confirmedPrompt } from '../../../shared/workflows/settings'
import { taskEffect, permitsSessionReuse, type TaskEffect } from '../../../shared/workflows/effects'
import type { WorkflowRun } from '../../../shared/workflows/journal'
import type { WindowConnection } from '../../ports/connection'
import type { WorkflowExecution, WorkflowExecutor, WorkflowOutcome } from '../executor'

const options = v.object({
  model: v.optional(v.picklist(models)),
  effort: v.optional(v.picklist(efforts)),
  skill: v.optional(v.pipe(v.string(), v.regex(/^[a-zA-Z0-9._-]+$/u)))
})
export interface PromptRequest extends v.InferOutput<typeof options> {
  takeWriter?: WorkflowExecution['takeWriter']
  environment: AbsolutePath
  cwd?: AbsolutePath | undefined
  page: WindowConnection
  prompt: string
  target: string
  readOnly: boolean
  reuse?: { level: 'full'; nodeId: string; runId: string; invocationId: number } | undefined
  stillAllowed: () => Promise<boolean>
  signal?: AbortSignal | undefined
}
interface Port {
  send(request: PromptRequest): Promise<{ sessionId: SessionId } | { reason: 'fail' | 'unknown' | 'checkout-busy' }>
}

/** Nur bestätigte Promptaufgaben desselben Laufs zählen. Ein verworfener Zweig ist keine Vorgabe. */
function previous(run: WorkflowRun) {
  const completed = new Set(run.checkpoints.at(-1)?.state.completed)
  for (const point of run.checkpoints.toReversed()) {
    if (point.kind !== 'answer' || point.decision !== 'accept' || !point.questionId) continue
    const id = readDecisionId(point.questionId)
    if (!id?.sessionId || id.runId !== run.runId || !completed.has(id.nodeId)) continue
    if (id.revision !== run.checkpoints.at(-1)?.state.revision) continue
    const waiting = run.checkpoints[point.sequence - 2]?.state.pending.find(
      (p) => p.invocationId === point.invocationId
    )
    if (waiting?.questionId === point.questionId && waiting.nodeId === id.nodeId && waiting.status === 'waiting')
      return id.sessionId
  }
  return undefined
}
function promptOf(input: WorkflowExecution) {
  const raw = input.node.settings?.['prompt']
  if (typeof raw !== 'string' || !raw.trim()) return undefined
  const names = templateReferences(raw)
  const values = input.run.checkpoints.at(-1)?.state.values
  if (!names || !values || names.some((name) => !Object.hasOwn(values, name))) return undefined
  return raw.replace(/\{\{([^{}]*)\}\}/gu, (_, key: string) => String(values[key.trim()]))
}
function ask(input: WorkflowExecution, sessionId?: SessionId): WorkflowOutcome {
  const { runId, revision, invocationId, nodeId } = input.command
  return { kind: 'ask', questionId: JSON.stringify({ runId, revision, invocationId, nodeId, sessionId }) }
}
function answer(input: WorkflowExecution): WorkflowOutcome {
  const { questionId, run, node, command } = input
  if (!questionId || command.kind !== 'resume') return { kind: 'unknown' }
  const point = run.checkpoints.find((p) => p.issued.includes(command.invocationId))
  const id = readDecisionId(questionId)
  if (!id || point?.kind !== 'answer' || point.questionId !== questionId) return { kind: 'unknown' }
  if (id.runId !== run.runId || id.revision !== command.revision || id.nodeId !== node.id) return { kind: 'unknown' }
  const waiting = run.checkpoints[point.sequence - 2]?.state.pending.find((p) => p.invocationId === point.invocationId)
  if (waiting?.questionId !== questionId || waiting.nodeId !== node.id) return { kind: 'unknown' }
  return readDecision(run, node, questionId, command.answer) ?? { kind: 'ask', questionId }
}
function resolveTarget(run: WorkflowRun, target: string) {
  if (target !== 'previous') return target
  const prior = previous(run)
  return prior ? 'selected:' + prior : undefined
}

function preparedPrompt(input: WorkflowExecution, effect: TaskEffect): PromptRequest | undefined {
  const { node, run, page, environment, signal, stillAllowed } = input
  const prompt = promptOf(input)
  const config = v.safeParse(options, { ...run.definition.settings, ...node.settings })
  if (effect.right !== 'prompt' || !page || !prompt || !config.success || signal?.aborted || !stillAllowed)
    return undefined
  const target = resolveTarget(run, effect.target)
  if (!target) return undefined
  const reuse = permitsSessionReuse(node, effect)
  return {
    ...(input.takeWriter && { takeWriter: input.takeWriter }),
    reuse: reuse
      ? { level: 'full', nodeId: node.id, runId: run.runId, invocationId: input.command.invocationId }
      : undefined,
    ...config.output,
    environment,
    ...(input.cwd && input.cwd !== environment && { cwd: input.cwd }),
    page,
    prompt,
    target,
    stillAllowed,
    readOnly: effect.level === 'read-only',
    signal
  }
}

async function execute(port: Port, input: WorkflowExecution): Promise<WorkflowOutcome> {
  const { node, run } = input
  if (node.kind === 'prompt' && !confirmedPrompt(node.settings?.['completion'])) return { kind: 'reject' }
  if (input.command.kind === 'resume') return answer(input)
  const effect = taskEffect(run.definition, node)
  if ('reason' in effect) return { kind: 'fail' }
  if (effect.right === 'human') return ask(input)
  const request = preparedPrompt(input, effect)
  if (!request) return { kind: 'fail' }
  if (request.target !== 'new' && !request.reuse) return { kind: 'reject' }
  const result = await port.send(request)
  if ('sessionId' in result) return ask(input, result.sessionId)
  return result.reason === 'checkout-busy' ? { kind: 'reject', blockedBy: result.reason } : { kind: result.reason }
}

/** Aufruf ausschließlich nach dem dauerhaften Anspruch durch WorkflowPolicy.perform. */
export function createInteractiveExecutor(port: Port): WorkflowExecutor {
  return {
    available: (node) => node.kind === 'prompt' || node.kind === 'human',
    execute: async (input) => ({ value: await execute(port, input) })
  }
}
