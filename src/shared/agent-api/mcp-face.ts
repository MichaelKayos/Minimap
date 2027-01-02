/**
 * Das MCP-Gesicht der Agenten-API (agenten-zugriff/14): Werkzeuge und Antworten des Servers `minimap`, abgeleitet aus
 * dem Katalog; die zwei festen Werkzeuge daneben stehen in `./fixed-tools.ts`. Dieselbe Quelle für den Server am Endpunkt (`src/main/agent-api/mcp-server.ts`) und über stdio
 * (`src/main/adapters/agent-api-stdio/`), wie `toolset.ts` der Erweiterungen.
 *
 * - **Name:** die Kennung, Punkt wird Unterstrich (`view.show` → `view_show`).
 * - **Auswahl:** Ein Werkzeug ist nur ein Aufruf mit dem Merkmal `mcpTool` (agenten-zugriff/40), nie ein Strom
 *   (agenten-zugriff/38): Die übrigen nennt `tools/list` nicht, und ihr Name ist unbekannt. Die Liste des Tors nennt
 *   sie weiter, denn die Hilfe der CLI liest sie.
 * - **Schemas:** `inputSchema` aus der Eingabe, oder das eigene der Operation (`publishedInput`); `outputSchema` ist die Hülle der Antwort, ein Wert oder ein Grund
 *   (`{ apiVersion, ok: true, result }` oder `{ apiVersion, ok: false, reason, detail? }`), dieselbe wie auf der CLI. Der
 *   Client des SDK prüft `structuredContent` auch bei `isError` gegen das Schema; darum deckt es beide Fälle.
 * - **Annotationen** aus der Wirkung, `destructiveHint` aus dem Merkmal `destructive`; `openWorldHint` ist immer `false`.
 * - **Antwort:** die Hülle in `structuredContent`, daneben eine kurze Textfassung, Bilder danach. Über
 *   `MCP_REPLY_MAX_BYTES` antwortet der Server selbst `reply-too-large`, mit Fassung.
 */
import * as v from 'valibot'
import { toJsonSchema } from '@valibot/to-json-schema'
import { MCP_REPLY_MAX_BYTES, replyBytes, type McpImage, type McpToolAnnotations } from '../mcp/tool-content'
import {
  AGENT_API_REASONS,
  AGENT_API_VERSION,
  isCall,
  isMcpTool,
  toolNameOf,
  traitsOf,
  type AgentCall,
  type AgentOperation,
  type JsonObject,
  type OperationCatalog,
  type OperationEffect
} from './define-operation'
import { publishedDetailSchema, refusalFields, type RefusalDetail } from './refusal-detail'

/** Die Operation zu einem Werkzeugnamen, oder `undefined`, wenn sie keins ist (`isMcpTool`). */
export function operationOfTool<C extends OperationCatalog>(catalog: C, tool: string): C[number] | undefined {
  return catalog.find((operation) => isMcpTool(operation) && toolNameOf(operation.id) === tool)
}

/** Je Wirkung die Hinweise, die nicht vom Merkmal `destructive` abhängen. */
const ANNOTATIONS: Readonly<Record<OperationEffect, Omit<McpToolAnnotations, 'destructiveHint'>>> = {
  read: { readOnlyHint: true, idempotentHint: true, openWorldHint: false },
  // Ohne `readOnlyHint` (agenten-zugriff/10): Zeigen liest nicht nur, zerstört aber nichts.
  navigate: { idempotentHint: true, openWorldHint: false },
  write: { readOnlyHint: false, idempotentHint: false, openWorldHint: false }
}

/** Die Hülle einer Antwort als Schema: ein Wert nach `result` oder ein Grund nach `reason`. */
export function envelopeWith(result: v.GenericSchema, reason: v.GenericSchema<string>) {
  const apiVersion = v.literal(AGENT_API_VERSION)
  return v.variant('ok', [
    v.object({ apiVersion, ok: v.literal(true), result }),
    v.object({ apiVersion, ok: v.literal(false), reason, detail: v.optional(publishedDetailSchema) })
  ])
}

/** Die Hülle zu einer Operation: ein Wert nach ihrer Ausgabe oder einer ihrer Gründe. */
export const envelopeOf = (operation: AgentCall) =>
  envelopeWith(operation.output, v.picklist([...new Set([...Object.keys(operation.reasons), ...AGENT_API_REASONS])]))

/** Ein Valibot-Schema als JSON-Schema, ohne `$schema`. */
export const jsonSchema = (schema: v.GenericSchema): Record<string, unknown> => {
  const { $schema: _, ...rest } = toJsonSchema(schema, { errorMode: 'ignore' })
  return rest
}

/** Ein Werkzeug in `tools/list`, mit beiden Schemas und Annotationen. */
export interface AgentApiTool {
  readonly name: string
  readonly description: string
  readonly inputSchema: Readonly<Record<string, unknown>>
  readonly outputSchema: Readonly<Record<string, unknown>>
  readonly annotations: McpToolAnnotations
}

/** Je Operation ihr Werkzeug, einmal gerechnet: Die Liste hängt vom Aufrufer ab und entsteht bei jeder Frage neu. */
const tools = new WeakMap<AgentCall, AgentApiTool>()

function inputSchemaOf({ input, publishedInput }: AgentOperation): JsonObject {
  if (typeof publishedInput === 'function') return publishedInput(jsonSchema(input))
  return publishedInput ?? jsonSchema(input)
}

export type PublishedSchemas = { readonly input: JsonObject } & Readonly<
  Partial<Record<'output' | 'snapshot' | 'change', JsonObject>>
>

/**
 * Die Schemas einer Operation, so wie Aufrufer sie sehen: die Eingabe wie in `tools/list` (mit `publishedInput`), dazu
 * die Ausgabe oder bei einem Strom Stand und Änderung; ohne die Hülle, die mit jeder Fassung wechselt.
 */
export function publishedSchemasOf(operation: AgentOperation): PublishedSchemas {
  const input = inputSchemaOf(operation)
  return isCall(operation)
    ? { input, output: jsonSchema(operation.output) }
    : { input, snapshot: jsonSchema(operation.snapshot), change: jsonSchema(operation.change) }
}

/** Eine Operation, wie der Katalog sie Aufrufern beschreibt: ihre Angaben und die vier Merkmale, ohne Schemas. */
export const catalogEntryOf = (operation: AgentOperation) => ({
  id: operation.id,
  description: operation.description,
  kind: operation.kind ?? 'call',
  effect: operation.effect,
  access: operation.access,
  ...traitsOf(operation)
})

/**
 * Die Beschreibung mit Kennungen statt Namen von MCP-Werkzeugen (`view_show` → `view.show`): Nur eine Kennung nehmen
 * `catalog.describe` und `call-operation` an. Übersetzt wird nach dem ganzen Katalog, denn der Text steht fest und verrät
 * keinen Zustand. So lesen MCP und CLI dasselbe, in `catalog.*` und in `search-catalog`.
 */
export const catalogDescriptionOf = (catalog: OperationCatalog, { description }: AgentOperation): string =>
  description.replace(/[a-z]+_[a-z-]+/g, (name) => operationOfTool(catalog, name)?.id ?? name)

function toolOf(operation: AgentCall): AgentApiTool {
  const known = tools.get(operation)
  if (known) return known
  const tool: AgentApiTool = {
    name: toolNameOf(operation.id),
    description: operation.description,
    inputSchema: inputSchemaOf(operation),
    outputSchema: { type: 'object', ...jsonSchema(envelopeOf(operation)) },
    annotations: {
      ...ANNOTATIONS[operation.effect],
      destructiveHint: traitsOf(operation).destructive,
      ...(operation.idempotent === false && { idempotentHint: false })
    }
  }
  tools.set(operation, tool)
  return tool
}

/** Die Operationen eines Katalogs, die ein eigenes Werkzeug sind; `tools/list` nennt dazu die zwei festen (`servedTools`). */
export const agentApiTools = (catalog: OperationCatalog): AgentApiTool[] => catalog.filter(isMcpTool).map(toolOf)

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
export interface AgentApiReply {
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
