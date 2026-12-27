import * as v from 'valibot'
import { actionId, subject, tool, cwd } from '../../../shared/sessions/native-values'
import { stripVTControlCharacters } from '../../../shared/terminal/vt-control'

const command = v.object({
  id: actionId,
  type: v.literal('commandExecution'),
  command: subject,
  cwd: v.optional(cwd),
  status: v.string(),
  exitCode: v.nullish(v.pipe(v.number(), v.safeInteger())),
  aggregatedOutput: v.nullish(v.string()),
  durationMs: v.optional(v.unknown()),
  commandActions: v.optional(v.unknown())
})
export const changedFiles = v.array(
  v.object({
    path: subject,
    diff: v.string(),
    kind: v.optional(v.object({ type: v.string(), move_path: v.nullish(subject), movePath: v.nullish(subject) }))
  })
)
const files = v.object({
  id: actionId,
  type: v.literal('fileChange'),
  status: v.string(),
  changes: changedFiles
})
type Tool = v.InferOutput<typeof tool>
const actions = v.pipe(
  v.array(v.object({ type: v.picklist(['read', 'listFiles', 'search']), path: v.nullish(subject) })),
  v.nonEmpty()
)
function exploration(data: unknown): Pick<Tool, 'exploration' | 'previewPath'> {
  const parsed = v.safeParse(actions, data)
  if (!parsed.success) return {}
  const list = parsed.output
  if (list.some((action) => action.type !== 'read')) return { exploration: 'search' }
  const path = list.length === 1 ? list[0]?.path : null
  return path ? { exploration: 'read', previewPath: path } : { exploration: 'read' }
}

export function capturedOutput(raw: string): NonNullable<Tool['output']> {
  const text = stripVTControlCharacters(raw.slice(0, 65536))
  return { text, truncated: raw.length > 65536 }
}
function status(value: string): Tool['status'] {
  switch (value) {
    case 'interrupted':
    case 'skipped':
    case 'declined':
    case 'completed':
    case 'failed':
      return value
    default:
      return 'unknown'
  }
}

// Nur Nachweise aus dem Werkzeug. Für einen Anbieterpatch ist keine lokale Vergleichsbasis belegt.
export function toolEvents(item: unknown): Tool[] {
  const result = v.safeParse(command, item)
  if (result.success) {
    const data = result.output
    const event: Tool = {
      action: 'command',
      actionId: data.id,
      provenance: 'provider',
      target: data.command,
      status: status(data.status),
      ...exploration(data.commandActions)
    }
    if (data.cwd) event.cwd = data.cwd
    if (data.exitCode != null) event.exitCode = data.exitCode
    if (v.is(v.pipe(v.number(), v.safeInteger(), v.minValue(0)), data.durationMs)) event.durationMs = data.durationMs
    if (data.aggregatedOutput != null) event.output = capturedOutput(data.aggregatedOutput)
    return [event]
  }
  const changes = v.safeParse(files, item)
  if (!changes.success) return []
  const data = changes.output
  const state = status(data.status)
  return data.changes.map((change) => ({
    action: 'file',
    actionId: data.id,
    target: change.kind?.move_path ?? change.kind?.movePath ?? change.path,
    ...(change.kind?.type === 'delete'
      ? { change: 'deleted' as const }
      : change.kind?.move_path || change.kind?.movePath
        ? { change: 'renamed' as const, previous: change.path }
        : {}),
    status: state,
    provenance: state === 'completed' ? 'provider' : 'proposal',
    diff: {
      base: null,
      coverage: change.diff.length > 262144 ? 'partial' : 'unknown',
      text: change.diff.slice(0, 262144)
    }
  }))
}
