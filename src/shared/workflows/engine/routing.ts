import type { WorkflowFlow, WorkflowNode } from '../model'
import { evaluateCondition } from '../bindings'
import type { Context, EngineState, Token } from './state'

export function enter(state: EngineState, nodeId: string, forks: Token['forks'] = [], via?: string) {
  if (via) state.trace?.push(via)
  state.tokens.push({ id: ++state.sequence, nodeId, forks, via, status: 'ready', finished: [] })
}
export function removeToken(state: EngineState, token: Token) {
  state.tokens = state.tokens.filter((t) => t !== token)
}

function choose(state: EngineState, flows: WorkflowFlow[]) {
  const values = new Map(Object.entries(state.values))
  const matching: WorkflowFlow[] = []
  for (const flow of flows) {
    if (flow.condition === undefined) continue
    const condition = evaluateCondition(flow.condition, values)
    if ('reason' in condition) return []
    if (condition.matches) matching.push(flow)
  }
  return matching.length ? matching : flows.filter((f) => f.condition === undefined)
}

function leave(ctx: Context, token: Token, node: WorkflowNode) {
  const { state, def } = ctx
  const config = ctx.settings.get(node.id)
  const outgoing = def.flows.filter(
    (f) => f.sourceId === node.id && f.id !== config?.onError && f.id !== config?.onTimeout
  )
  const flows = node.kind === 'parallel' ? outgoing : choose(state, outgoing)
  if (!flows.length || (node.kind !== 'parallel' && flows.length !== 1)) return false
  const frame = flows.length > 1 ? { id: ++state.sequence, count: flows.length, parentId: node.parentId } : undefined
  removeToken(state, token)
  for (const flow of flows) {
    const stack = frame ? [...token.forks, { ...frame, branch: flow.id }] : token.forks
    enter(state, flow.targetId, stack, flow.id)
  }
  return true
}

// Ein Durchlauf einer Verzweigung bildet eine eigene Gruppe, auch in Schleifen.
function join(ctx: Context, token: Token, node: WorkflowNode) {
  const { state, def } = ctx
  const frame = token.forks.at(-1)
  const incoming = def.flows.filter((f) => f.targetId === node.id)
  if (node.kind === 'parallel' && incoming.length === 1) return true
  if (!frame || frame.parentId !== node.parentId) return false
  token.status = 'joining'
  const group = state.tokens.filter((t) => t.status === 'joining' && t.forks.at(-1)?.id === frame.id)
  if (group.length < frame.count) return false
  if (node.kind === 'parallel' && !incoming.every((flow) => group.some((t) => t.via === flow.id))) return false
  if (node.kind === 'end' && group.some((t) => !def.nodes.some((n) => n.id === t.nodeId && n.kind === 'end')))
    return false
  state.tokens = state.tokens.filter((t) => t === token || !group.includes(t))
  token.forks = token.forks.slice(0, -1)
  token.status = 'ready'
  return true
}

function end(ctx: Context, token: Token, node: WorkflowNode) {
  while (token.forks.length && token.forks.at(-1)?.parentId === node.parentId) {
    if (!join(ctx, token, node)) return token.status === 'joining'
  }
  if (!node.parentId) {
    removeToken(ctx.state, token)
    return true
  }
  token.nodeId = node.parentId
  token.status = 'leaving'
  return true
}

function beginTask(state: EngineState, token: Token, node: WorkflowNode) {
  if (state.completed.includes(node.id)) {
    state.completed = state.completed.filter((id) => id !== node.id)
    for (const key of Object.keys(state.values)) {
      if (key.startsWith(node.id + '.') && !Object.hasOwn(state.initial, key)) delete state.values[key]
    }
  }
  token.status = 'active'
}

export function route(ctx: Context, token: Token) {
  const { state, def } = ctx
  const node = def.nodes.find((n) => n.id === token.nodeId)
  if (!node) return false
  if (token.status === 'leaving') {
    if (!state.completed.includes(node.id)) state.completed.push(node.id)
    return leave(ctx, token, node)
  }
  state.trace?.push(node.id)
  switch (node.kind) {
    case 'end':
      return end(ctx, token, node)
    case 'parallel':
      if (!join(ctx, token, node)) return token.status === 'joining'
      return leave(ctx, token, node)
    case 'start':
    case 'exclusive':
      return leave(ctx, token, node)
    case 'subprocess': {
      const start = def.nodes.find((n) => n.parentId === node.id && n.kind === 'start')
      if (!start) return false
      token.nodeId = start.id
      return true
    }
    case 'agent':
    case 'human':
    case 'prompt':
    case 'service':
    case 'call':
      beginTask(state, token, node)
      return true
  }
}
