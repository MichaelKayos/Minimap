import { caller, inheritedEnd, descendants } from '../runs/family'
import type { AbsolutePath } from '../../../shared/brands'
import type { EngineCommand } from '../../../shared/workflows/engine'
import type { WorkflowRun, HoldReason } from '../../../shared/workflows/journal'
import { taskEffect, type TaskEffect } from '../../../shared/workflows/effects'
import type { WindowConnection } from '../../ports/connection'
import type { PrepareWorkspace, WorkflowExecutor, WorkflowOutcome, WorkflowExecution } from '../executor'
import type { createWorkflowPolicy } from '../policy'
import type { createWorkflowRuns } from '../runs'
import type { Change } from '../runs/storage'

/** Das Fenster, aus dem ein Auftrag kommt (architecture/112). */
type Owner = WindowConnection

interface Delivery {
  callChild: (input: WorkflowExecution) => Promise<WorkflowOutcome>
  environment: AbsolutePath
  owns?: (page: Owner | undefined) => boolean
  prepareWorkspace?: PrepareWorkspace | undefined
  executors: WorkflowExecutor[]
  runs: ReturnType<typeof createWorkflowRuns>
  policy: ReturnType<typeof createWorkflowPolicy>
  changed: (runId: string) => void
}

type Reply = { value: WorkflowOutcome } | { reason: HoldReason }

/** Nur Schritte ohne externen Verbrauch dürfen mit Null veranschlagt werden. */
function localCost(effect: TaskEffect, command: EngineCommand) {
  const local = ['human', 'wait', 'file', 'ticket', 'git'].includes(effect.right)
  const message = effect.right === 'message' && effect.target === 'human:local'
  const confirmation = effect.right === 'prompt' && command.kind === 'resume'
  return local || message || confirmation ? { estimate: { tokens: 0, cost: 0 } } : {}
}

export function createDispatch(parts: Delivery) {
  const { environment, executors, runs, policy, changed } = parts
  const paused = new Map<string, EngineCommand[]>()
  const controllers = new Map<string, Set<AbortController>>()

  function accept(result: Change, page?: Owner) {
    if ('reason' in result) return result
    const { run, commands } = result
    // Der Abbruch steht für alle beteiligten Läufe bereits im Journal.
    if (result.interrupted) {
      for (const id of result.interrupted) stop(id)
      for (const id of result.interrupted) changed(id)
    }
    const kind = run.checkpoints.at(-1)?.kind
    if (kind === 'stop' || kind === 'cancel') stop(run.runId)
    changed(run.runId)
    for (const command of commands) void launch(command, page)
    return { runId: run.runId }
  }

  function terminated(run: WorkflowRun, signal: AbortSignal) {
    if (signal.aborted) return true
    if (!caller(run)) return false
    const list = runs.list()
    return 'reason' in list || !!inheritedEnd(run, list.runs)
  }

  async function perform(run: WorkflowRun, command: EngineCommand, signal: AbortSignal, page?: Owner): Promise<Reply> {
    if (terminated(run, signal) || (parts.owns && !parts.owns(page))) return { reason: 'denied' }
    const node = run.definition.nodes.find((n) => n.id === command.nodeId)
    const checkpoint = run.checkpoints.at(-1)
    if (!node || !checkpoint) return { reason: 'stale' }
    const executor = executors.find((e) => e.available(node))
    if (!executor) return { reason: 'unavailable' }
    const effect = taskEffect(run.definition, node)
    if ('reason' in effect) return effect
    const { right, target } = effect
    const questionId = run.checkpoints.find((c) => c.issued.includes(command.invocationId))?.questionId
    const result = await policy.perform<WorkflowOutcome>(
      { command, checkpoint: checkpoint.sequence, right, target, ...localCost(effect, command) },
      async ({ node, run, secrets, stillAllowed: check }) => {
        const stillAllowed = async () => (await check()) && !terminated(run, signal)
        if (terminated(run, signal)) return { value: { kind: 'unknown' } }
        if (parts.owns && !parts.owns(page)) return { value: { kind: 'unknown' } }
        const asking = run.checkpoints.at(-1)?.state.compensating === node.id && command.kind === 'execute'
        const prepare = right === 'wait' || asking ? undefined : parts.prepareWorkspace
        const prepared = prepare && (await prepare({ environment, command, node, run, stillAllowed, signal }))
        if (
          prepared &&
          ('reason' in prepared || signal.aborted || !(await stillAllowed()) || (parts.owns && !parts.owns(page)))
        )
          return { value: { kind: 'unknown' } }
        return executor.execute({
          node,
          run,
          secrets,
          command,
          environment,
          cwd: prepared?.cwd,
          callChild: parts.callChild,
          stillAllowed,
          signal,
          page,
          questionId
        })
      }
    )
    if ('value' in result && result.value.kind === 'reject' && result.value.blockedBy)
      return { reason: result.value.blockedBy }
    return result
  }

  function finish(command: EngineCommand, reply: Reply, page?: Owner) {
    const { runId, invocationId, revision } = command
    const read = runs.get(runId)
    if ('reason' in read) return
    const checkpoint = read.run.checkpoints.at(-1)
    if (!checkpoint || checkpoint.state.revision !== revision) return
    const { sequence, state } = checkpoint
    if ('reason' in reply && reply.reason === 'stale' && state.status === 'paused') {
      paused.set(runId, [...(paused.get(runId) ?? []), command])
      return
    }
    if ('reason' in reply && !['duplicate', 'uncertain', 'sensitive'].includes(reply.reason)) {
      if (state.status !== 'stopped' && state.status !== 'cancelled')
        accept(runs.hold(runId, sequence, invocationId, reply.reason), page)
      return
    }
    const outcome = 'value' in reply ? reply.value : ({ kind: 'unknown' } as const)
    const next = runs.apply({ ...outcome, runId, invocationId, revision }, sequence)
    if ('reason' in next && next.reason === 'sensitive') {
      accept(runs.apply({ kind: 'unknown', runId, invocationId, revision }, sequence), page)
    } else accept(next, page)
  }

  // Nur ein vor dem Start abgewiesener Prüfpunkt darf nach einem parallelen
  // Fortschritt neu gelesen werden. Eine unklare Wirkung bleibt zum Abgleich stehen.
  async function launch(command: EngineCommand, page?: Owner) {
    const { runId } = command
    const controller = new AbortController()
    const active = controllers.get(runId) ?? new Set<AbortController>()
    controllers.set(runId, active.add(controller))
    try {
      for (;;) {
        const read = runs.get(runId)
        if ('reason' in read) return
        const length = read.run.checkpoints.length
        const reply = await perform(read.run, command, controller.signal, page)
        if ('reason' in reply && reply.reason === 'stale') {
          const latest = runs.get(runId)
          if (!('reason' in latest) && latest.run.checkpoints.length > length) continue
        }
        finish(command, reply, page)
        return
      }
    } catch {
      finish(command, { reason: 'uncertain' }, page)
    } finally {
      active.delete(controller)
      if (!active.size) controllers.delete(runId)
    }
  }

  function resume(runId: string, page?: Owner) {
    const waiting = paused.get(runId) ?? []
    paused.delete(runId)
    for (const command of waiting) void launch(command, page)
  }
  function stop(runId: string) {
    paused.delete(runId)
    for (const controller of controllers.get(runId) ?? []) controller.abort()
  }
  // Das Abbruchsignal fordert nur das Ende an. Erst nach Rückkehr des
  // Ausführers entfernt launch den zugehörigen Controller.
  function interruption(runId: string) {
    const ledger = runs.list()
    if ('reason' in ledger) return ledger
    const children = descendants(runId, ledger.runs)
    if (controllers.has(runId) || children.some((child) => controllers.has(child.runId)))
      return { reason: 'effectPending' } as const
    if (children.some(unresolved)) return { reason: 'unsafeRestart' } as const
    return undefined
  }
  return { accept, resume, stop, interruption }
}

function unresolved(run: WorkflowRun) {
  return run.checkpoints.at(-1)?.state.pending.some((p) => ['unknown', 'running', 'waiting'].includes(p.status))
}
