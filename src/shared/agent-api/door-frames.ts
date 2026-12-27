/**
 * Die Rahmen der lokalen Tür (agenten-zugriff/16, ADR 0034, Nachtrag zu ADR 0024): Die CLI `minimap` schickt je
 * Aufruf eine Zeile JSON, die App antwortet mit einer Zeile. Die Tür spricht nur den Katalog der Agenten-API mit
 * eigener Fassung (`AGENT_API_VERSION`), nicht den internen Vertrag; `build` von CLI und App muss nicht gleich sein.
 * Rein: kein Node, kein Electron.
 *
 * - **Anfrage:** `{ apiVersion, operation, input, tokens: { agent?, client? }, folder? }`. Die Tokens kommen aus der
 *   Umgebung der CLI (`MINIMAP_AGENT_TOKEN`, `MINIMAP_CLIENT_TOKEN`); `folder` ist `--folder` oder der Arbeitsordner.
 *   Er ändert die Umgebung des Aufrufers nicht: Die kommt aus dem Token (Ticket 15).
 * - **Liste:** `{ apiVersion, list, tokens }` fragt, welche Operationen der Aufrufer sieht (`./door-list.ts`).
 * - **Antwort:** die Hülle `{ apiVersion, ok, result | reason, detail? }` wie auf der CLI und im MCP-Gesicht, dazu die
 *   Textfassung (`text`) und, ab Ticket 09, Bilder (`images`). `--json` gibt nur die Hülle aus.
 * - **Fassung:** Eine andere Hauptnummer ergibt `api-version-mismatch`, bevor der Rest des Rahmens zählt.
 */
import * as v from 'valibot'
import { AGENT_API_VERSION, type AgentApiReason } from './define-operation'
import { agentApiReply, type AgentApiAnswer } from './mcp-face'
import { readRefusalDetail, refusalFields, type RefusalDetail } from './refusal-detail'

/** Die Datei mit der Adresse der Tür, relativ zu den Nutzerdaten der App; Ordner 0700, Datei 0600. */
export const AGENT_DOOR_FILE = ['agent-api', 'door.json'] as const

/** Länger darf eine Zeile an der Tür nicht werden (Bilder in base64 eingeschlossen); sonst endet die Verbindung. */
export const AGENT_DOOR_MAX_LINE = 8 * 1024 * 1024

/** Die Hauptnummer einer Fassung, oder `undefined`, wenn der Text keine Fassung ist. */
function majorOf(version: string): number | undefined {
  const match = /^(\d+)\.\d+$/.exec(version)
  return match ? Number(match[1]) : undefined
}

/** Spricht die Gegenseite dieselbe Hauptnummer wie diese Fassung? */
function sameMajor(version: string): boolean {
  const theirs = majorOf(version)
  return theirs !== undefined && theirs === majorOf(AGENT_API_VERSION)
}

const token = v.optional(v.pipe(v.string(), v.maxLength(256)))

/** Eine Anfrage an der Tür. */
const doorRequestSchema = v.object({
  apiVersion: v.string(),
  operation: v.pipe(v.string(), v.maxLength(128)),
  input: v.unknown(),
  tokens: v.optional(v.object({ agent: token, client: token }), {}),
  folder: v.optional(v.pipe(v.string(), v.maxLength(4096)))
})
type DoorRequest = v.InferOutput<typeof doorRequestSchema>

/** Die Frage nach den Operationen des Aufrufers (`./door-list.ts`). */
const doorListSchema = v.object({
  list: v.object({ known: v.optional(v.pipe(v.array(v.string()), v.maxLength(1_000))) }),
  tokens: v.optional(v.object({ agent: token, client: token }), {})
})

/** Nur die Fassung: Sie wird vor dem Rest gelesen. */
const versionOnly = v.object({ apiVersion: v.string() })

type FrameReason = Extract<AgentApiReason, 'api-version-mismatch' | 'invalid-input'>

/** Die Anfrage, `api-version-mismatch` bei anderer Hauptnummer, sonst `invalid-input`. */
export function readDoorRequest(
  frame: unknown
): DoorRequest | v.InferOutput<typeof doorListSchema> | { reason: FrameReason } {
  const version = v.safeParse(versionOnly, frame)
  if (!version.success) return { reason: 'invalid-input' }
  if (!sameMajor(version.output.apiVersion)) return { reason: 'api-version-mismatch' }
  const list = v.safeParse(doorListSchema, frame)
  if (list.success) return list.output
  const request = v.safeParse(doorRequestSchema, frame)
  return request.success ? request.output : { reason: 'invalid-input' }
}

const imageSchema = v.object({ mimeType: v.picklist(['image/png', 'image/webp']), data: v.string() })

/** Eine Antwort der Tür, so wie die CLI sie liest. */
const doorReplySchema = v.variant('ok', [
  v.object({
    apiVersion: v.string(),
    ok: v.literal(true),
    result: v.unknown(),
    text: v.optional(v.string()),
    images: v.optional(v.array(imageSchema))
  }),
  v.object({
    apiVersion: v.string(),
    ok: v.literal(false),
    reason: v.pipe(v.string(), v.maxLength(128)),
    // Roh: Was davon lesbar ist, sagt `readRefusalDetail`; eine unlesbare Einzelheit macht die Antwort nie ungültig.
    detail: v.optional(v.unknown())
  })
])
type RawReply = v.InferOutput<typeof doorReplySchema>
export type DoorReply =
  | Extract<RawReply, { ok: true }>
  | { apiVersion: string; ok: false; reason: string; detail?: RefusalDetail }

/**
 * Die Hülle allein, wie `--json` sie ausgibt: ohne Textfassung und Bilder. Der Grund bleibt ein freier Text (bis 128
 * Zeichen im Schema): CLI und App können verschiedene Fassungen sein, und ein Grund, den die CLI nicht kennt, soll
 * ankommen und nach seiner Klasse einen Exitcode bekommen, statt die Antwort ungültig zu machen.
 */
type AgentApiEnvelope =
  | { apiVersion: string; ok: true; result: unknown }
  | { apiVersion: string; ok: false; reason: string; detail?: RefusalDetail }

export function envelopeOfReply(reply: DoorReply): AgentApiEnvelope {
  return reply.ok
    ? { apiVersion: reply.apiVersion, ok: true, result: reply.result }
    : { apiVersion: reply.apiVersion, ok: false, ...refusalFields(reply) }
}

/** Ein Grund als Antwort, mit der Fassung dieser Seite. */
export function refusedReply(reason: string, detail?: RefusalDetail): DoorReply {
  return { apiVersion: AGENT_API_VERSION, ok: false, ...refusalFields({ reason, detail }) }
}

/** Die Antwort auf einen Aufruf, mit derselben Obergrenze wie das MCP-Gesicht (`agentApiReply`). */
export function doorReplyOf(answer: AgentApiAnswer): DoorReply {
  const reply = agentApiReply(answer)
  if (reply.isError) {
    return refusedReply(String(reply.structured['reason']), readRefusalDetail(reply.structured['detail']))
  }
  const images = reply.images ?? []
  return {
    apiVersion: AGENT_API_VERSION,
    ok: true,
    result: reply.structured['result'],
    text: reply.text,
    ...(images.length > 0 && { images: images.map((image) => ({ ...image })) })
  }
}

/** Was der Client der Tür zurückgibt (`AgentDoorClient.ask`): eine rohe Zeile oder, ohne App, den Grund. */
type DoorAsked = { reply: unknown } | { reason: 'app-not-running' | 'no-answer' }

/** Die Antwort aus dem, was die Tür zurückgab: ohne App `app-not-running`, eine fremde Zeile `operation-failed`. */
export function doorReplyOfAsked(asked: DoorAsked): DoorReply {
  if ('reason' in asked)
    return refusedReply(asked.reason === 'app-not-running' ? 'app-not-running' : 'operation-failed')
  const reply = v.safeParse(doorReplySchema, asked.reply)
  if (!reply.success) return refusedReply('operation-failed')
  if (reply.output.ok) return reply.output
  const { apiVersion, reason, detail } = reply.output
  return { apiVersion, ok: false, ...refusalFields({ reason, detail: readRefusalDetail(detail) }) }
}

/** Die Antwort der Tür wieder als Antwort einer Operation, so wie der stdio-Server `minimap` sie ausgibt. */
export function answerOfDoorReply(reply: DoorReply): AgentApiAnswer {
  if (!reply.ok) return refusalFields(reply)
  return {
    ok: true,
    value: reply.result,
    ...(reply.text !== undefined && { text: reply.text }),
    ...(reply.images && { images: reply.images })
  }
}

/** Die Anfrage der CLI an die Tür. */
export function doorRequest(parts: {
  operation: string
  input: unknown
  tokens: { agent?: string | undefined; client?: string | undefined }
  folder?: string
}): DoorRequest {
  const tokens = {
    ...(parts.tokens.agent !== undefined && { agent: parts.tokens.agent }),
    ...(parts.tokens.client !== undefined && { client: parts.tokens.client })
  }
  return {
    apiVersion: AGENT_API_VERSION,
    operation: parts.operation,
    input: parts.input,
    tokens,
    ...(parts.folder !== undefined && { folder: parts.folder })
  }
}
