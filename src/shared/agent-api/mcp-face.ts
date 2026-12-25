/**
 * Das MCP-Gesicht der Agenten-API (agenten-zugriff/14): Werkzeuge und Antworten des Servers `minimap`, abgeleitet aus
 * dem Katalog. Dieselbe Quelle für den Server am Endpunkt (`src/main/agent-api/mcp-server.ts`) und über stdio
 * (`src/main/adapters/agent-api-stdio/`), wie `toolset.ts` der Erweiterungen.
 *
 * - **Name:** die Kennung, Punkt wird Unterstrich (`view.show` → `view_show`).
 * - **Schemas:** `inputSchema` aus der Eingabe, oder das eigene der Operation (`publishedInput`); `outputSchema` ist die Hülle der Antwort, ein Wert oder ein Grund
 *   (`{ apiVersion, ok: true, result }` oder `{ apiVersion, ok: false, reason, detail? }`), dieselbe wie auf der CLI. Der
 *   Client des SDK prüft `structuredContent` auch bei `isError` gegen das Schema; darum deckt es beide Fälle.
 * - **Annotationen** aus der Wirkung; `openWorldHint` ist immer `false`.
 * - **Antwort:** die Hülle in `structuredContent`, daneben eine kurze Textfassung, Bilder danach. Über
 *   `MCP_REPLY_MAX_BYTES` antwortet der Server selbst `reply-too-large`, mit Fassung.
 */
import * as v from 'valibot'
import { toJsonSchema } from '@valibot/to-json-schema'
import { MCP_REPLY_MAX_BYTES, replyBytes, type McpImage, type McpToolAnnotations } from '../mcp/tool-content'
import {
  AGENT_API_REASONS,
  AGENT_API_VERSION,
  toolNameOf,
  type AgentOperation,
  type OperationCatalog,
  type OperationEffect
} from './define-operation'
import { publishedDetailSchema, refusalFields, type RefusalDetail } from './refusal-detail'

/** Die Operation zu einem Werkzeugnamen, oder `undefined`. */
export function operationOfTool<C extends OperationCatalog>(catalog: C, tool: string): C[number] | undefined {
  return catalog.find((operation) => toolNameOf(operation.id) === tool)
}

const ANNOTATIONS: Readonly<Record<OperationEffect, McpToolAnnotations>> = {
  read: { readOnlyHint: true, destructiveHint: false, idempotentHint: true, openWorldHint: false },
  // Ohne `readOnlyHint` (agenten-zugriff/10): Zeigen liest nicht nur, zerstört aber nichts.
  navigate: { destructiveHint: false, idempotentHint: true, openWorldHint: false },
  write: { readOnlyHint: false, destructiveHint: true, idempotentHint: false, openWorldHint: false }
}

/** Die Hülle einer Antwort als Schema: ein Wert nach der Ausgabe der Operation oder einer ihrer Gründe. */
export function envelopeOf(operation: AgentOperation) {
  const apiVersion = v.literal(AGENT_API_VERSION)
  return v.variant('ok', [
    v.object({ apiVersion, ok: v.literal(true), result: operation.output }),
    v.object({
      apiVersion,
      ok: v.literal(false),
      reason: v.picklist([...new Set([...Object.keys(operation.reasons), ...AGENT_API_REASONS])]),
      detail: v.optional(publishedDetailSchema)
    })
  ])
}

const jsonSchema = (schema: v.GenericSchema): Record<string, unknown> => {
  const { $schema: _, ...rest } = toJsonSchema(schema, { errorMode: 'ignore' })
  return rest
}

/** Ein Werkzeug in `tools/list`, mit beiden Schemas und Annotationen. */
interface AgentApiTool {
  readonly name: string
  readonly description: string
  readonly inputSchema: Readonly<Record<string, unknown>>
  readonly outputSchema: Readonly<Record<string, unknown>>
  readonly annotations: McpToolAnnotations
}

/** Je Operation ihr Werkzeug, einmal gerechnet: Die Liste hängt vom Aufrufer ab und entsteht bei jeder Frage neu. */
const tools = new WeakMap<AgentOperation, AgentApiTool>()

function inputSchemaOf({ input, publishedInput }: AgentOperation): Readonly<Record<string, unknown>> {
  if (typeof publishedInput === 'function') return publishedInput(jsonSchema(input))
  return publishedInput ?? jsonSchema(input)
}

function toolOf(operation: AgentOperation): AgentApiTool {
  const known = tools.get(operation)
  if (known) return known
  const tool: AgentApiTool = {
    name: toolNameOf(operation.id),
    description: operation.description,
    inputSchema: inputSchemaOf(operation),
    outputSchema: { type: 'object', ...jsonSchema(envelopeOf(operation)) },
    annotations: { ...ANNOTATIONS[operation.effect], ...(operation.idempotent === false && { idempotentHint: false }) }
  }
  tools.set(operation, tool)
  return tool
}

/** Die Werkzeuge eines Katalogs, wie `tools/list` sie nennt. */
export const agentApiTools = (catalog: OperationCatalog): AgentApiTool[] => catalog.map(toolOf)

/**
 * Was das Tor auf einen Aufruf antwortet: ein Wert, wahlweise mit Textfassung und Bildern, oder ein Grund.
 * Der Grund ist hier bewusst ein freier Text: Diese Form liegt auf dem Draht (stdio, Tür), und die Gegenseite kann
 * eine neuere App mit Gründen sein, die dieser Build noch nicht kennt. Ein unbekannter Grund soll durchgehen und
 * nach seiner Klasse abgebildet werden, nicht die Antwort verwerfen. In der App gibt das Tor nur Gründe des
 * Katalogs (`GateAnswer` in `src/main/agent-api/gate.ts`).
 */
export type AgentApiAnswer =
  | { ok: true; value: unknown; text?: string; images?: readonly McpImage[] }
  | { reason: string; detail?: RefusalDetail }

/** Die Antwort in der Form, die beide Gesichter ausgeben. */
interface AgentApiReply {
  isError: boolean
  structured: Record<string, unknown>
  text: string
  images?: readonly McpImage[]
}

function refusal(reason: string, detail?: RefusalDetail): AgentApiReply {
  const reply: AgentApiReply = {
    isError: true,
    structured: { apiVersion: AGENT_API_VERSION, ok: false, ...refusalFields({ reason, detail }) },
    text: detail ? `refused: ${reason} ${JSON.stringify(detail)}` : `refused: ${reason}`
  }
  return detail && replyBytes(reply) > MCP_REPLY_MAX_BYTES ? refusal(reason) : reply
}

/** Die Antwort auf einen Aufruf; über `MCP_REPLY_MAX_BYTES` statt ihrer der Grund `reply-too-large`. */
export function agentApiReply(answer: AgentApiAnswer): AgentApiReply {
  if ('reason' in answer) return refusal(answer.reason, answer.detail)
  const reply: AgentApiReply = {
    isError: false,
    structured: { apiVersion: AGENT_API_VERSION, ok: true, result: answer.value },
    text: answer.text ?? JSON.stringify(answer.value),
    ...(answer.images && answer.images.length > 0 && { images: answer.images })
  }
  return replyBytes(reply) > MCP_REPLY_MAX_BYTES ? refusal('reply-too-large') : reply
}
