/**
 * Die Handler von `ecs.explain` und `ecs.replay` (studio-ecs/35): derselbe Auswerter wie am Studio-MCP-Server, nur auf
 * der geprüften Eingabe, ohne Projekt und ohne Fenster.
 */
import type { ecsExplainOperation, ecsReplayOperation } from '../../../shared/agent-api/operations/ecs-decision'
import { markingExplain, markingReplay } from '../../../shared/studio/ecs-operations'
import { callerScope, type OperationHandler } from '../gate'

const explain: OperationHandler<typeof ecsExplainOperation> = {
  scope: callerScope,
  async run({ input }) {
    const answer = markingExplain.call(input)
    return 'reason' in answer ? { reason: 'invalid-input' } : { ok: true, value: answer.result }
  }
}

const replay: OperationHandler<typeof ecsReplayOperation> = {
  scope: callerScope,
  async run({ input }) {
    const answer = markingReplay.call(input)
    if (!('reason' in answer)) return { ok: true, value: answer.result }
    return { reason: answer.reason === 'mismatch' ? 'record-mismatch' : 'invalid-input' }
  }
}

export const ecsDecisionHandlers = { 'ecs.explain': explain, 'ecs.replay': replay } as const
