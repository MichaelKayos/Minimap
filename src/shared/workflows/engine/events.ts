import type { Context, EngineValues, Pending, TaskEvent, Token, EngineReason } from './state'
import { dispatch } from './schedule'
import { enter, removeToken } from './routing'

function consume(ctx: Context, p: Pending) {
  ctx.state.pending = ctx.state.pending.filter((other) => other !== p)
}

function finish(ctx: Context, t: Token, p: Pending, outputs?: EngineValues) {
  const prefix = p.itemId === undefined ? p.nodeId : p.nodeId + '.' + p.itemId
  for (const [key, value] of Object.entries(outputs ?? {})) ctx.state.values[prefix + '.' + key] = value
  consume(ctx, p)
  if (p.itemId !== undefined) t.finished.push(p.itemId)
  if (t.finished.length === (ctx.settings.get(t.nodeId)?.taskList.length ?? 0)) t.status = 'leaving'
}

function fail(ctx: Context, t: Token, p: Pending, timeout: boolean) {
  const config = ctx.settings.get(t.nodeId)
  const id = timeout ? config?.onTimeout : config?.onError
  const flow = ctx.def.flows.find((f) => f.id === id && f.sourceId === t.nodeId)
  // Andere laufende Listeneinträge dürfen nicht durch einen Fehlerpfad verschwinden.
  if (ctx.state.compensating || !flow || ctx.state.pending.some((other) => other !== p && other.tokenId === t.id)) {
    p.status = 'failed'
    return
  }
  consume(ctx, p)
  removeToken(ctx.state, t)
  enter(ctx.state, flow.targetId, t.forks, flow.id)
}

function revise(ctx: Context, t: Token, targetId: string): EngineReason | undefined {
  const { state, def } = ctx
  const index = state.completed.indexOf(targetId)
  const target = def.nodes.find((n) => n.id === targetId)
  const current = def.nodes.find((n) => n.id === t.nodeId)
  if (
    !target ||
    target.parentId !== current?.parentId ||
    index < 0 ||
    state.tokens.length !== 1 ||
    state.pending.length !== 1
  )
    return 'unsafeRestart'
  const expired = state.completed.splice(index)
  for (const key of Object.keys(state.values)) {
    if (expired.some((id) => key.startsWith(id + '.'))) delete state.values[key]
  }
  state.pending = []
  state.revision++
  removeToken(state, t)
  enter(state, targetId, t.forks)
  return undefined
}

function rerun(
  ctx: Context,
  t: Token,
  p: Pending,
  event: Extract<TaskEvent, { kind: 'retry' | 'revise' }>
): EngineReason | undefined {
  const paused = ctx.state.status === 'paused'
  // Das Ergebnis eines laufenden Auftrags gilt auch in der Pause; ausgeführt wird die Revision erst nach ihr.
  if (!event.safeToRepeat || (paused && (event.kind !== 'revise' || p.status !== 'running'))) return 'unsafeRestart'
  if (event.kind === 'revise' && (p.status === 'running' || p.status === 'rejected'))
    return revise(ctx, t, event.targetId)
  if (event.kind !== 'retry' || (p.status !== 'failed' && p.status !== 'rejected')) return 'unsafeRestart'
  consume(ctx, p)
  return undefined
}

function answer(ctx: Context, t: Token, p: Pending, questionId: string, response: string): EngineReason | undefined {
  if (p.status !== 'waiting' || questionId !== p.questionId) return 'stale'
  if (ctx.state.status === 'paused' || ctx.state.steps >= ctx.state.limits.maxSteps) return 'invalidTransition'
  consume(ctx, p)
  ctx.state.steps++
  dispatch(ctx, t, p.itemId, response)
  return undefined
}

export function receive(ctx: Context, event: TaskEvent): EngineReason | undefined {
  const p = ctx.state.pending.find((item) => item.invocationId === event.invocationId)
  const t = ctx.state.tokens.find((token) => token.id === p?.tokenId)
  if (!p || !t) return 'stale'
  if (event.kind === 'retry' || event.kind === 'revise') return rerun(ctx, t, p, event)
  if (event.kind === 'answer') return answer(ctx, t, p, event.questionId, event.answer)
  if (event.kind === 'reconcile') {
    if (p.status !== 'unknown') return 'stale'
    if (event.outcome === 'completed') finish(ctx, t, p, event.outputs)
    else fail(ctx, t, p, false)
    return undefined
  }
  if (p.status !== 'running') return 'stale'
  return deliver(ctx, t, p, event)
}
function deliver(ctx: Context, t: Token, p: Pending, event: TaskEvent): EngineReason | undefined {
  switch (event.kind) {
    case 'retry':
    case 'revise':
    case 'answer':
    case 'reconcile':
      return 'invalidTransition'
    case 'ask':
      if (!event.questionId) return 'invalidTransition'
      p.questionId = event.questionId
      p.status = 'waiting'
      break
    case 'complete':
      finish(ctx, t, p, event.outputs)
      break
    case 'fail':
    case 'timeout':
      fail(ctx, t, p, event.kind === 'timeout')
      break
    case 'unknown':
      p.status = 'unknown'
      break
    case 'reject':
      p.status = 'rejected'
      break
  }
  return undefined
}
