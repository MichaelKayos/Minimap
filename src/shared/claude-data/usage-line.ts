/**
 * Was eine Zeile eines Transkripts über Verbrauch und Herkunft sagt (kosten/02,
 * Felder nach `.scratch/kosten/research/verbrauch-quellen.md`). Das Format ist
 * intern: Gelesen werden nur die Felder unten, nachsichtig; ein ungültiger Wert
 * gilt als nicht gesetzt. Nicht gelesen werden `toolUseResult.usage` und
 * `totalTokens` (nur die letzte Antwort eines Subagenten), `usage.iterations`
 * (steckt schon in den Hauptwerten) und `output_tokens_details` (steckt in
 * `output_tokens`).
 */
import * as v from 'valibot'
import { orUndefined } from '../util/lenient'
import { type SessionId, sessionIdFrom } from '../brands'
import { type Json, parseLine } from './transcript-lines'
import { type PriceConditions, type TokenCounts, UNKNOWN } from './usage-sums'

const count = orUndefined(v.pipe(v.number(), v.minValue(0)))
const text = orUndefined(v.string())

const usageSchema = v.object({
  input_tokens: count,
  output_tokens: count,
  cache_read_input_tokens: count,
  /** Ältere Zeilen haben nur die Summe ohne Teilung nach Dauer. */
  cache_creation_input_tokens: count,
  cache_creation: orUndefined(v.object({ ephemeral_5m_input_tokens: count, ephemeral_1h_input_tokens: count })),
  server_tool_use: orUndefined(v.object({ web_search_requests: count, web_fetch_requests: count })),
  service_tier: text,
  speed: text,
  inference_geo: text
})

const lineSchema = v.object({
  type: text,
  sessionId: text,
  /** Nur in Antworten, die eine Abzweigung aus ihrem Ursprung kopiert hat. */
  requestSessionId: text,
  timestamp: text,
  cwd: text,
  effort: text,
  requestedModel: text,
  message: orUndefined(v.object({ id: text, model: text, usage: orUndefined(usageSchema) }))
})

const costStateSchema = v.object({
  totalCostUSD: v.pipe(v.number(), v.minValue(0)),
  modelUsage: orUndefined(v.record(v.string(), v.object({ costUSD: count }))),
  totalDuration: count,
  totalAPIDuration: count,
  hasUnknownModelCost: orUndefined(v.boolean())
})

const routeSchema = v.object({ provider: text, credential: text })

const derivedFromSchema = v.object({ sessions: v.array(v.object({ id: text, via: text })) })

const worktreeStateSchema = v.object({ worktreeSession: orUndefined(v.object({ originalCwd: text })) })

/** Die gemeldeten Werte einer Zeile `cost-state`, Beträge in US-Dollar, Dauern in ms. */
export interface CostState {
  totalCostUSD: number
  /** Gemeldete Kosten je Modell. */
  byModel: Record<string, number>
  /** Laufzeit. */
  totalDuration?: number
  /** Modellzeit; kann größer sein als die Laufzeit (parallele Subagenten). */
  totalAPIDuration?: number
  hasUnknownModelCost: boolean
}

/** Provider und Anmeldung aus `api-request-route`, fehlende als `UNKNOWN`. */
export interface Route {
  provider: string
  credential: string
}

/** Eine Antwort des Modells mit ihrem Verbrauch; Stufe, Tempo und Ort nur, wenn sie abweichen. */
interface Answer extends PriceConditions {
  messageId: string
  model: string
  requestedModel?: string
  effort: string
  timestamp?: string
  tokens: TokenCounts
}

/** Was eine Zeile beiträgt. Jedes Feld fehlt, wenn die Zeile es nicht hat. */
export interface UsageFacts {
  /** Zeitstempel einer Nachricht, die nicht aus einem Ursprung kopiert ist. */
  timestamp?: string
  /** Zeitstempel einer Antwort, die eine Abzweigung aus ihrem Ursprung kopiert hat. */
  copiedAt?: string
  cwd?: string
  answer?: Answer
  cost?: CostState
  route?: Route
  /** Der Ursprung einer Abzweigung (`derived-from` mit `via: "fork"`). */
  forkOf?: SessionId
  /** `worktree-state.worktreeSession.originalCwd`. */
  originalCwd?: string
}

const MESSAGE_TYPES = new Set(['user', 'assistant'])

/** Zeilen ohne Nachricht, die Claude Code am Ende eines Laufs oder beim Abzweigen schreibt. */
const METADATA = new Map<string, (json: Json) => UsageFacts>([
  ['cost-state', (json) => costOf(json)],
  ['api-request-route', (json) => routeOf(json)],
  ['derived-from', (json) => forkOf(json)],
  ['worktree-state', (json) => worktreeOf(json)]
])

/** Eine gelesene Zeile: das ganze Objekt für weitere Teile des Lesens (kosten/12), dazu was sie zum Verbrauch beiträgt. */
export interface ParsedLine {
  json: Json
  facts: UsageFacts
  /**
   * Aus dem Ursprung einer Abzweigung kopiert (`requestSessionId` ≠ `sessionId`): zählt beim Ursprung. Das Feld tragen
   * nur kopierte Antworten; die übrigen kopierten Zeilen erkennt `fork-copies.ts` an ihrer Stelle in der Datei.
   */
  copied: boolean
}

/** Liest eine Zeile; eine kaputte oder fremde ist `undefined`. */
export function parseUsageLine(line: string): ParsedLine | undefined {
  const json = parseLine(line)
  if (!json) return undefined
  const read = v.safeParse(lineSchema, json)
  if (!read.success) return undefined
  const entry = read.output
  const copied = entry.requestSessionId !== undefined && entry.requestSessionId !== entry.sessionId
  return { json, facts: factsOf(json, entry, copied), copied }
}

/** Was die Zeile beiträgt; eine kaputte oder fremde Zeile trägt nichts bei. */
export function usageFactsOf(line: string): UsageFacts {
  return parseUsageLine(line)?.facts ?? {}
}

function factsOf(json: Json, entry: v.InferOutput<typeof lineSchema>, copied: boolean): UsageFacts {
  const metadata = entry.type === undefined ? undefined : METADATA.get(entry.type)
  if (metadata) return metadata(json)
  const facts: UsageFacts = {}
  if (entry.cwd) facts.cwd = entry.cwd
  // Kopierte Zeilen einer Abzweigung zählen beim Ursprung, auch mit ihrem Zeitstempel; er zeigt nur, bis wann kopiert ist.
  if (copied && entry.type === 'assistant' && entry.timestamp) facts.copiedAt = entry.timestamp
  if (copied || !entry.type || !MESSAGE_TYPES.has(entry.type)) return facts
  if (entry.timestamp) facts.timestamp = entry.timestamp
  const answer = entry.type === 'assistant' ? answerOf(entry) : undefined
  if (answer) facts.answer = answer
  return facts
}

function answerOf(entry: v.InferOutput<typeof lineSchema>): Answer | undefined {
  const message = entry.message
  const usage = message?.usage
  // Ohne ID lässt sich eine Antwort nicht einmal zählen; `<synthetic>` schreibt Claude Code selbst.
  if (!message?.id || !usage || message.model === '<synthetic>') return undefined
  const model = message.model ?? UNKNOWN
  const answer: Answer = { messageId: message.id, model, effort: entry.effort ?? UNKNOWN, tokens: tokensOf(usage) }
  if (entry.requestedModel && entry.requestedModel !== model) answer.requestedModel = entry.requestedModel
  if (entry.timestamp) answer.timestamp = entry.timestamp
  return { ...answer, ...conditionsOf(usage) }
}

/** Was von `standard`, `standard` und `global` abweicht; ein fehlender Wert gilt als dieser. */
function conditionsOf({ service_tier, speed, inference_geo }: v.InferOutput<typeof usageSchema>): PriceConditions {
  const conditions: PriceConditions = {}
  if (service_tier !== undefined && service_tier !== 'standard') conditions.serviceTier = service_tier
  if (speed !== undefined && speed !== 'standard') conditions.speed = speed
  if (inference_geo !== undefined && inference_geo !== 'global') conditions.inferenceGeo = inference_geo
  return conditions
}

function tokensOf(usage: v.InferOutput<typeof usageSchema>): TokenCounts {
  const split = usage.cache_creation
  return {
    input: usage.input_tokens ?? 0,
    output: usage.output_tokens ?? 0,
    // Ohne Teilung gilt die Vorgabe der API, 5 Minuten.
    cacheWrite5m: split ? (split.ephemeral_5m_input_tokens ?? 0) : (usage.cache_creation_input_tokens ?? 0),
    cacheWrite1h: split?.ephemeral_1h_input_tokens ?? 0,
    cacheRead: usage.cache_read_input_tokens ?? 0,
    webSearch: usage.server_tool_use?.web_search_requests ?? 0,
    webFetch: usage.server_tool_use?.web_fetch_requests ?? 0,
    answers: 1
  }
}

function costOf(json: unknown): UsageFacts {
  const read = v.safeParse(costStateSchema, json)
  if (!read.success) return {}
  const { totalCostUSD, modelUsage = {}, totalDuration, totalAPIDuration, hasUnknownModelCost } = read.output
  const byModel: Record<string, number> = {}
  for (const [model, usage] of Object.entries(modelUsage))
    if (usage.costUSD !== undefined) byModel[model] = usage.costUSD
  const cost: CostState = { totalCostUSD, byModel, hasUnknownModelCost: hasUnknownModelCost ?? false }
  if (totalDuration !== undefined) cost.totalDuration = totalDuration
  if (totalAPIDuration !== undefined) cost.totalAPIDuration = totalAPIDuration
  return { cost }
}

function routeOf(json: unknown): UsageFacts {
  const read = v.safeParse(routeSchema, json)
  if (!read.success) return {}
  return { route: { provider: read.output.provider || UNKNOWN, credential: read.output.credential || UNKNOWN } }
}

function forkOf(json: unknown): UsageFacts {
  const read = v.safeParse(derivedFromSchema, json)
  const origin = read.success ? read.output.sessions.find((source) => source.via === 'fork') : undefined
  const id = sessionIdFrom(origin?.id)
  return id ? { forkOf: id } : {}
}

function worktreeOf(json: unknown): UsageFacts {
  const read = v.safeParse(worktreeStateSchema, json)
  const originalCwd = read.success ? read.output.worktreeSession?.originalCwd : undefined
  return originalCwd ? { originalCwd } : {}
}
