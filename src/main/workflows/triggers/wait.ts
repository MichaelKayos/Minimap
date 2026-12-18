import * as v from 'valibot'
import { waitSchema, detects, type WaitFor } from '../../../shared/workflows/triggers'
import type { WorkflowExecutor } from '../executor'
import type { TriggerSources } from './sources'
import type { createWorkflowRuns } from '../runs'
import type { createDispatch } from '../monitor/dispatch'
import type { WindowConnection } from '../../ports/connection'
import type { WorkflowRun } from '../../../shared/workflows/journal'

const marker = v.pipe(
  v.string(),
  v.parseJson(),
  v.strictObject({ wait: v.literal(true), stamp: v.string(), due: v.number() })
)
export function automaticQuestion(text: string) {
  return v.is(marker, text)
}

async function ready(sources: TriggerSources, wait: WaitFor, id: string) {
  const parsed = v.safeParse(marker, id)
  if (!parsed.success) return false
  if (wait.kind === 'timer') return sources.now() >= parsed.output.due
  const current = await sources.read(wait)
  return current !== undefined && detects(wait.kind, parsed.output.stamp, current)
}

export function waitExecutor(sources: TriggerSources): WorkflowExecutor {
  return {
    available: (node) => node.kind === 'human' && node.settings?.['wait'] !== undefined,
    async execute({ node, command, questionId }) {
      const parsed = v.safeParse(waitSchema, node.settings?.['wait'])
      if (!parsed.success) return { value: { kind: 'reject' } }
      const wait = parsed.output
      if (command.kind === 'resume') {
        if (!questionId || !automaticQuestion(questionId) || command.answer !== 'observed')
          return { value: { kind: 'reject' } }
        return { value: { kind: 'complete' } }
      }
      const stamp = wait.kind === 'timer' ? '' : await sources.read(wait)
      if (stamp === undefined) return { value: { kind: 'fail' } }
      const due = wait.kind === 'timer' ? sources.now() + wait.minutes * 60000 : 0
      return { value: { kind: 'ask', questionId: JSON.stringify({ wait: true, stamp, due }) } }
    }
  }
}

export async function resumeWaits(
  sources: TriggerSources,
  run: WorkflowRun,
  runs: ReturnType<typeof createWorkflowRuns>,
  accept: ReturnType<typeof createDispatch>['accept'],
  page?: WindowConnection
) {
  const last = run.checkpoints.at(-1)
  if (!last || ['paused', 'stopped', 'cancelled', 'completed'].includes(last.state.status)) return
  for (const pending of last.state.pending) {
    if (pending.status !== 'waiting' || !pending.questionId || !automaticQuestion(pending.questionId)) continue
    const node = run.definition.nodes.find((n) => n.id === pending.nodeId)
    const parsed = v.safeParse(waitSchema, node?.settings?.['wait'])
    if (!parsed.success || !(await ready(sources, parsed.output, pending.questionId))) continue
    const { runId, revision, invocationId, questionId } = pending
    accept(
      runs.apply({ kind: 'answer', runId, revision, invocationId, questionId, answer: 'observed' }, last.sequence),
      page
    )
    // Der nächste Poll liest den neuen Prüfpunkt, bevor ein weiterer Zweig startet.
    return
  }
}
