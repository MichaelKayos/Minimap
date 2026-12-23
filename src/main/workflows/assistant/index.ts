import { randomUUID } from 'node:crypto'
import * as v from 'valibot'
import { readOnlyReply, type ReplyPorts } from '../../providers'
import type { AbsolutePath } from '../../../shared/brands'
import type { AssistantRequest, AssistantResult } from '../../../shared/contract/workflow-assistant'
import { fillPlaceholders, type PromptTextOf } from '../../../shared/prompts/text-of'
import { assistantChange, applySuggestion, type Suggestion } from '../../../shared/workflows/assistant'
import { readWorkflow } from '../../../shared/workflows/model'
interface Ports extends ReplyPorts {
  /** Die Texte des Katalogs der Prompts (cli-aufrufe/22). */
  promptText: PromptTextOf
  allow(): Promise<boolean>
  known(kind: 'agent' | 'skill', name: string): Promise<boolean>
}
const invalid = { reason: 'invalid' } as const
const cancelled = { reason: 'cancelled' } as const
const failed = { reason: 'failed' } as const
const changes = v.pipe(
  v.string(),
  v.parseJson(),
  v.strictObject({ changes: v.pipe(v.array(assistantChange), v.minLength(1), v.maxLength(24)) })
)
const notes = v.pipe(
  v.string(),
  v.parseJson(),
  v.strictObject({
    notes: v.pipe(v.array(v.pipe(v.string(), v.trim(), v.nonEmpty(), v.maxLength(8000))), v.maxLength(24))
  })
)

// Die Form einer Aufgabe ist das Schema, das `assistantChange` liest; die Texte nennen es über `{{task}}`.
const task =
  '{"kind":"task","type":"prompt"|"agent"|"human","name":string,"prompt"?:string,"agentId"?:"agent:slug","skill"?:string}'
const formats = { analysis: 'assistant.analysis', draft: 'assistant.draft', edit: 'assistant.edit' } as const

function instruction(texts: PromptTextOf, request: AssistantRequest) {
  const { mode, selection, definition, instructions } = request
  const graph = {
    name: definition.name,
    nodes: definition.nodes.map(({ id, kind, name, parentId }) => ({ id, kind, name, parentId })),
    lanes: definition.lanes.map(({ id, name }) => ({ id, name })),
    flows: definition.flows.map(({ id, sourceId, targetId }) => ({ id, sourceId, targetId }))
  }
  return [
    texts('assistant.frame'),
    fillPlaceholders(texts(formats[mode]), { task }),
    JSON.stringify({ instructions, selection, graph })
  ].join('\n')
}

function inScope(request: AssistantRequest, change: Suggestion['change']) {
  if (request.mode === 'draft') return change.kind === 'task' && !change.after && !request.definition.nodes.length
  const id = change.kind === 'task' ? change.after : change.id
  return !!id && (!request.selection || id === request.selection)
}
async function unresolved(change: Suggestion['change'], known: Ports['known']) {
  const missing: string[] = []
  if (change.kind !== 'task') return missing
  if (change.agentId && !(await known('agent', change.agentId))) missing.push(change.agentId)
  if (change.skill && !(await known('skill', change.skill))) missing.push(change.skill)
  return missing
}
async function decode(raw: string, request: AssistantRequest, known: Ports['known']): Promise<AssistantResult> {
  if (request.mode === 'analysis') {
    const analysis = v.safeParse(notes, raw)
    return analysis.success ? analysis.output : invalid
  }
  const response = v.safeParse(changes, raw)
  if (!response.success) return invalid
  const result: Suggestion[] = []
  for (const change of response.output.changes) {
    if (!inScope(request, change)) return invalid
    const proposal = { id: 'ai_' + randomUUID(), change, unresolved: [] }
    const next = applySuggestion({ past: [], present: request.definition, future: [] }, proposal)
    if ('reason' in next) return invalid
    result.push({ ...proposal, unresolved: await unresolved(change, known) })
  }
  return { changes: result }
}

export async function askWorkflowAssistant(
  ports: Ports,
  environment: AbsolutePath,
  request: AssistantRequest,
  signal: AbortSignal
): Promise<AssistantResult> {
  const read = readWorkflow(request.definition)
  if ('reason' in read) return invalid
  try {
    const response = await readOnlyReply(
      ports,
      environment,
      'workflow-assistant',
      instruction(ports.promptText, request),
      signal,
      () => ports.allow()
    )
    if ('reason' in response) return response
    return await decode(response.body, request, ports.known)
  } catch {
    return signal.aborted ? cancelled : failed
  }
}
