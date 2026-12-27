/**
 * Werkzeugaufrufe der eigenen Schleife als Ereignisse der nativen Session: welche Art (`read`, `file`, `other`),
 * welches Ziel, welche Ausgabe; und die Freigabe einer Dateiänderung als Anfrage `file` mit Vorschlag, im selben
 * Format wie bei Claude, damit Prüfstand und „Für diese Session erlauben“ (ollama-integration/07) gleich greifen.
 * Ein Werkzeug ohne Diff fragt mit einer Anfrage `tool` (ollama-integration/10).
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../../../shared/brands'
import type { NativeEvent } from '../../../shared/sessions/native-session'
import { actionId, identifier, nativeRequestId } from '../../../shared/sessions/native-values'
import type { ChangePreview, ToolListing } from '../../ports/local-tools'
import type { OllamaTool, OllamaToolCall } from '../../ports/ollama-api'

type ToolBody = Extract<NativeEvent, { kind: 'tool' }>['tool']
type RequestBody = Extract<NativeEvent, { kind: 'requested' }>['request']
const OUTPUT_LIMIT = 65536
const SUBJECT_LIMIT = 4096
const PREVIEW_LIMIT = 262144

/** Die Werkzeuge für das Modell. Im Profil „nur lesen“ nur die ohne Freigabe. */
export function offeredTools(listing: readonly ToolListing[], readOnly: boolean): OllamaTool[] {
  return listing
    .filter((tool) => !readOnly || tool.approval === 'none')
    .map(({ name, description, inputSchema }) => ({ name, description, parameters: inputSchema }))
}

const reads: Record<string, ToolBody['exploration']> = { read_file: 'read', list_dir: 'read', search: 'search' }
const writes = new Set(['edit_file', 'write_file'])
const shortText = v.pipe(v.string(), v.nonEmpty(), v.maxLength(SUBJECT_LIMIT))

// Kennungen prüft schon das Lesen des Streams (`chat-wire.ts`); der Ersatz greift nie.
const fallbackAction = v.parse(actionId, 'call')
function actionIdOf(call: OllamaToolCall) {
  const parsed = v.safeParse(actionId, call.id)
  return parsed.success ? parsed.output : fallbackAction
}

function argument(call: OllamaToolCall, key: string): string | undefined {
  const value = call.arguments[key]
  return v.is(shortText, value) ? value : undefined
}

/** Das laufende Werkzeug; das Ziel ist der Pfad (bei `search` das Muster). */
export function runningTool(call: OllamaToolCall, cwd: AbsolutePath): ToolBody {
  const exploration = reads[call.name]
  const action = exploration ? 'read' : writes.has(call.name) ? 'file' : 'other'
  const target = call.name === 'search' ? argument(call, 'pattern') : (argument(call, 'path') ?? call.name)
  return {
    actionId: actionIdOf(call),
    action,
    ...(exploration && { exploration }),
    ...(target && { target }),
    cwd,
    status: 'running',
    provenance: action === 'file' ? 'proposal' : 'provider'
  }
}

export function finishedTool(
  running: ToolBody,
  status: 'completed' | 'failed' | 'declined' | 'interrupted',
  text: string,
  preview?: ChangePreview
): ToolBody {
  return {
    ...running,
    ...(preview && { target: preview.entry }),
    status,
    provenance: status === 'completed' ? 'provider' : running.provenance,
    ...(text && { output: { text: text.slice(0, OUTPUT_LIMIT), truncated: text.length > OUTPUT_LIMIT } }),
    ...(preview &&
      status === 'completed' && {
        diff: { base: null, coverage: 'complete' as const, text: preview.diff.slice(0, PREVIEW_LIMIT) }
      })
  }
}

/** Der Vorschlag wie bei Claude: `write` mit dem neuen Inhalt, `edit` mit „- alt“ und „+ neu“ je Zeile. */
function changeOf(call: OllamaToolCall): RequestBody['change'] {
  const content = call.arguments['content']
  if (call.name === 'write_file' && typeof content === 'string') return { operation: 'write', preview: content }
  const old = call.arguments['old']
  const replacement = call.arguments['new']
  if (call.name !== 'edit_file' || typeof old !== 'string' || typeof replacement !== 'string') return
  const lines = [...old.split('\n').map((line) => '- ' + line), ...replacement.split('\n').map((line) => '+ ' + line)]
  return { operation: 'edit', preview: lines.join('\n') }
}

/** Eine Anfrage `tool` ohne Diff: Werkzeug und Eingabe als Betreff; zu lang keine (die Schleife lehnt dann ab). */
function toolRequest(
  call: OllamaToolCall,
  requestId: RequestBody['requestId'],
  serverEntry: string | undefined
): RequestBody | undefined {
  const name = v.safeParse(identifier, call.name)
  const subject = v.safeParse(shortText, `${call.name}\n${JSON.stringify(call.arguments, null, 2)}`)
  const entry = v.safeParse(v.optional(identifier), serverEntry)
  if (!name.success || !subject.success || !entry.success) return undefined
  const request: RequestBody = {
    requestId,
    actionId: actionIdOf(call),
    kind: 'tool',
    tool: name.output,
    subject: subject.output
  }
  return entry.output === undefined ? request : { ...request, serverEntry: entry.output }
}

/**
 * Die Anfrage zur Freigabe: mit Vorschau eine Dateiänderung `file`, ohne (Minimaps eigene MCP-Werkzeuge,
 * ollama-integration/10) eine Anfrage `tool`. Zu groß oder ungültig keine (die Schleife lehnt dann ab).
 */
export function approvalRequest(
  call: OllamaToolCall,
  preview: ChangePreview | undefined,
  requestId: string,
  serverEntry?: string
) {
  const parsed = v.safeParse(nativeRequestId, requestId)
  if (!parsed.success) return undefined
  if (!preview) return toolRequest(call, parsed.output, serverEntry)
  const change = changeOf(call)
  if (!change || change.preview.length > PREVIEW_LIMIT) return undefined
  const subject = v.safeParse(shortText, preview.entry)
  if (!subject.success) return undefined
  const request: RequestBody = {
    requestId: parsed.output,
    actionId: actionIdOf(call),
    kind: 'file',
    subject: subject.output,
    change
  }
  return request
}
