/**
 * `/api/chat` auf der Leitung: der Körper der Anfrage und das Lesen einer NDJSON-Zeile mit Valibot (Befund §3).
 * Eine Zeile ergibt Stücke (Text, Denken, ganze Werkzeugaufrufe) und am Ende den Abschluss. Was nicht passt, ist
 * `invalid`; eine Zeile mit `error` ist `refused`. Den Text des Fehlers liest niemand.
 */
import * as v from 'valibot'
import type { OllamaChatDone, OllamaChatPart, OllamaChatRequest, OllamaMessage } from '../../ports/ollama-api'

function wireMessage(message: OllamaMessage) {
  return {
    role: message.role,
    content: message.content,
    ...(message.toolCalls?.length && {
      tool_calls: message.toolCalls.map((call) => ({
        id: call.id,
        function: { name: call.name, arguments: call.arguments }
      }))
    }),
    ...(message.toolCallId && { tool_call_id: message.toolCallId }),
    ...(message.toolName && { tool_name: message.toolName }),
    ...(message.images?.length && { images: message.images })
  }
}

/** Der Körper für `POST /api/chat`. Denkschritte früherer Antworten gehen nicht mit: Sie kosten nur Kontext. */
export function chatBody(request: OllamaChatRequest) {
  return {
    model: request.model,
    stream: true,
    messages: request.messages.map(wireMessage),
    ...(request.tools?.length && {
      tools: request.tools.map((tool) => ({ type: 'function', function: tool }))
    }),
    ...(request.think !== undefined && { think: request.think }),
    ...(request.format && { format: request.format }),
    options: { num_ctx: request.contextLength }
  }
}

const count = v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0)), 0)
const call = v.object({
  id: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))),
  function: v.object({
    name: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
    arguments: v.optional(v.record(v.string(), v.unknown()), {})
  })
})
const line = v.object({
  message: v.optional(
    v.object({
      content: v.optional(v.string(), ''),
      thinking: v.optional(v.string(), ''),
      tool_calls: v.optional(v.array(call), [])
    })
  ),
  done: v.optional(v.boolean(), false),
  done_reason: v.optional(v.string()),
  prompt_eval_count: count,
  eval_count: count
})
const refusedLine = v.object({ error: v.unknown() })

type ChatLine =
  | { kind: 'parts'; parts: OllamaChatPart[]; done?: OllamaChatDone }
  | { kind: 'refused' }
  | { kind: 'invalid' }

/** Eine Zeile des Streams. Ein Aufruf ohne `id` bekommt eine eigene von `newId`, die sich nie wiederholt. */
export function readChatLine(value: unknown, newId: () => string): ChatLine {
  if (v.is(refusedLine, value)) return { kind: 'refused' }
  const parsed = v.safeParse(line, value)
  if (!parsed.success) return { kind: 'invalid' }
  const { message, done, done_reason, prompt_eval_count, eval_count } = parsed.output
  const parts: OllamaChatPart[] = []
  if (message?.thinking) parts.push({ kind: 'thinking', text: message.thinking })
  if (message?.content) parts.push({ kind: 'text', text: message.content })
  for (const item of message?.tool_calls ?? [])
    parts.push({
      kind: 'tool-call',
      id: item.id ?? newId(),
      name: item.function.name,
      arguments: item.function.arguments
    })
  if (!done) return { kind: 'parts', parts }
  const doneReason = done_reason === 'length' ? 'length' : 'stop'
  return { kind: 'parts', parts, done: { doneReason, promptTokens: prompt_eval_count, outputTokens: eval_count } }
}
