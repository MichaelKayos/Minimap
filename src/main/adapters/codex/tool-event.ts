import * as v from 'valibot'
import { actionId, subject, tool } from '../../../shared/sessions/native-values'

const command = v.object({
  id: actionId,
  type: v.literal('commandExecution'),
  command: subject,
  status: v.string(),
  exitCode: v.nullish(v.pipe(v.number(), v.safeInteger())),
  aggregatedOutput: v.nullish(v.string())
})
const files = v.object({
  id: actionId,
  type: v.literal('fileChange'),
  status: v.string(),
  changes: v.array(v.object({ path: subject, diff: v.string() }))
})
type Tool = v.InferOutput<typeof tool>
function status(value: string): Tool['status'] {
  switch (value) {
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
      status: status(data.status)
    }
    if (data.exitCode != null) event.exitCode = data.exitCode
    if (data.aggregatedOutput != null) {
      const text = data.aggregatedOutput.slice(0, 65536)
      event.output = { text, truncated: text.length !== data.aggregatedOutput.length }
    }
    return [event]
  }
  const changes = v.safeParse(files, item)
  if (!changes.success) return []
  const data = changes.output
  const state = status(data.status)
  return data.changes.map((change) => ({
    action: 'file',
    actionId: data.id,
    target: change.path,
    status: state,
    provenance: state === 'completed' ? 'provider' : 'proposal',
    diff: {
      base: null,
      coverage: change.diff.length > 262144 ? 'partial' : 'unknown',
      text: change.diff.slice(0, 262144)
    }
  }))
}
