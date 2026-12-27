import type { Context, EngineState, Execution, Pending, Token, Transition } from './state'
import { route } from './routing'

export function dispatch(ctx: Context, token: Token, itemId?: string, answer?: string) {
  const { state } = ctx
  const address = {
    runId: state.runId,
    revision: state.revision,
    invocationId: ++state.sequence,
    nodeId: token.nodeId,
    itemId
  }
  state.pending.push({ ...address, tokenId: token.id, status: 'running' })
  ctx.commands.push(answer === undefined ? { ...address, kind: 'execute' } : { ...address, kind: 'resume', answer })
}

function inFlight(p: Pending) {
  return p.status === 'running' || p.status === 'unknown' || p.status === 'waiting'
}
function readyItem(config: Execution, token: Token, pending: Pending[]) {
  if (!config.taskList.length) return pending.length ? undefined : { itemId: undefined }
  const item = config.taskList.find(
    (t) =>
      !token.finished.includes(t.id) &&
      !pending.some((p) => p.itemId === t.id) &&
      t.dependsOn.every((id) => token.finished.includes(id))
  )
  return item ? { itemId: item.id } : undefined
}

function schedule(ctx: Context) {
  const { state } = ctx
  if (state.pending.filter(inFlight).length >= state.limits.maxParallel) return false
  for (const token of state.tokens) {
    if (token.status !== 'active') continue
    const config = ctx.settings.get(token.nodeId)
    if (!config || !config.dependsOn.every((id) => state.completed.includes(id))) continue
    const pending = state.pending.filter((p) => p.tokenId === token.id)
    if (config.maxParallel && pending.length >= config.maxParallel) continue
    const item = readyItem(config, token, pending)
    if (!item) continue
    dispatch(ctx, token, item.itemId)
    return true
  }
  return false
}

function status(state: EngineState): EngineState['status'] {
  if (!state.tokens.length) return 'completed'
  if (state.pending.some((p) => p.status === 'unknown')) return 'blocked'
  if (state.pending.some((p) => p.status === 'failed')) return 'failed'
  if (state.pending.some((p) => p.status === 'rejected')) return 'rejected'
  if (state.pending.some((p) => p.status === 'running')) return 'running'
  return state.pending.length ? 'waiting' : 'blocked'
}

export function settle(ctx: Context): Transition {
  const { state, commands } = ctx
  if (state.status === 'paused') return { state, commands }
  while (state.steps < state.limits.maxSteps) {
    const token = state.tokens.find((t) => t.status === 'ready' || t.status === 'leaving')
    if (token) {
      if (!route(ctx, token)) {
        state.status = 'blocked'
        return { state, commands }
      }
    } else if (!schedule(ctx)) break
    state.steps++
  }
  state.status = status(state)
  return { state, commands }
}
