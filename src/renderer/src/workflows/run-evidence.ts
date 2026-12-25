import * as v from 'valibot'
import { sessionByAnyId, type Session } from '../../../shared/session'
import { sessionIdFrom, type SessionId } from '../../../shared/brands'
import { relativePath } from '../../../shared/workflow/paths'
import type { WorkflowRun, WorkflowCheckpoint } from '../../../shared/workflows/journal'
import type { WorkflowNode } from '../../../shared/workflows/model'
import { readDecisionId } from '../../../shared/workflows/decision'
import { readFactsMarker } from '../../../shared/workflows/facts'
import { taskEffect } from '../../../shared/workflows/effects'
import { workflowIsolation } from '../../../shared/workflows/git'
import { taskSettingsSchema } from '../../../shared/workflows/settings'
import { serviceAction } from '../../../shared/workflows/service'

function sessionOf(run: WorkflowRun, point: WorkflowCheckpoint, nodeId: string) {
  const checkpoints = run.checkpoints.slice(0, point.sequence)
  for (const entry of checkpoints.toReversed()) {
    if (entry.kind !== 'ask' || !entry.questionId) continue
    const link = readFactsMarker(entry.questionId) ?? readDecisionId(entry.questionId)
    if (link?.runId !== run.runId || link.nodeId !== nodeId || link.revision !== point.state.revision) continue
    const proof = entry.state.pending.find((p) => p.invocationId === link.invocationId && p.nodeId === nodeId)
    if (proof?.questionId === entry.questionId && proof.status === 'waiting') return link.sessionId
  }
  return undefined
}

/** Der offene Auftrag scheiterte mit einem Grund, der sagt: Es ging sicher nichts hinaus. */
function neverSent(run: WorkflowRun, point: WorkflowCheckpoint, invocationId: number | undefined) {
  return run.checkpoints
    .slice(0, point.sequence)
    .some((entry) => entry.invocationId === invocationId && entry.blockedBy === 'unsupported-session')
}

function candidate(run: WorkflowRun, node: WorkflowNode, sessions: Session[]) {
  const effect = taskEffect(run.definition, node)
  if ('reason' in effect) return undefined
  if (effect.target.startsWith('selected:')) return sessionIdFrom(effect.target.slice('selected:'.length))
  const named = sessions.filter((s) => s.title && 'named:' + s.title === effect.target)
  return named.length === 1 ? named[0]?.id : undefined
}

function artifactPaths(node: WorkflowNode, point: WorkflowCheckpoint) {
  const paths = new Set<string>()
  const add = (path: unknown) => {
    if (typeof path === 'string' && relativePath(path) === path) paths.add(path)
  }
  const action = serviceAction(node)
  if (action?.kind === 'file' || action?.kind === 'ticket') add(action.target)
  add(node.settings?.['artifact'])
  const schema = v.safeParse(taskSettingsSchema.entries.outputs, node.settings?.['outputs'])
  if (schema.success)
    for (const output of schema.output) {
      if (output.type !== 'file' || output['secret'] || output['sensitive'] || output['secretRef']) continue
      add(point.state.values[node.id + '.' + output.name])
    }
  return [...paths]
}

function isolated(run: WorkflowRun, node: WorkflowNode) {
  if (node.kind === 'human') return false
  const effect = taskEffect(run.definition, node)
  if ('reason' in effect) return true
  return effect.level !== 'read-only' && workflowIsolation(run.definition, node) === 'worktree'
}

export function evidenceAt(run: WorkflowRun, point: WorkflowCheckpoint, sessions: Session[]) {
  const completed = new Set(point.state.completed)
  const pending = new Map(point.state.pending.map((p) => [p.nodeId, p]))
  return run.definition.nodes.flatMap((node) => {
    const current = pending.get(node.id)
    const done = completed.has(node.id) && !current
    if (!done && !current) return []
    const prompt = node.kind === 'prompt'
    const sessionId = prompt ? sessionOf(run, point, node.id) : undefined
    const files = done ? artifactPaths(node, point) : []
    if (!prompt && !files.length) return []
    const id = sessionId ?? (current?.status === 'unknown' ? candidate(run, node, sessions) : undefined)
    const session = id ? sessionByAnyId(sessions, id) : undefined
    return [
      {
        nodeId: node.id,
        prompt,
        files,
        id,
        session,
        confirmed: !!sessionId,
        notSent: !!current && neverSent(run, point, current.invocationId),
        isolated: isolated(run, node),
        recovering: current?.status === 'unknown'
      }
    ]
  })
}

export function knownSession(sessions: Session[], id: SessionId) {
  return sessions.find((item) => item.id === id)
}
