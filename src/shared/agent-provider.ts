import * as v from 'valibot'
import { sessionIdSchema, type AbsolutePath } from './brands'

export const AGENT_PROVIDER_IDS = ['claude', 'gemini'] as const
export type AgentProviderId = (typeof AGENT_PROVIDER_IDS)[number]
export const DEFAULT_PROVIDER_ID: AgentProviderId = 'claude'
export const agentProviderIdSchema = v.picklist(AGENT_PROVIDER_IDS)

/** Fällt bei fehlender oder ungültiger Provider-ID sauber auf den Standardanbieter zurück. */
export function resolveProviderId(value: unknown): AgentProviderId {
  const parsed = v.safeParse(agentProviderIdSchema, value)
  return parsed.success ? parsed.output : DEFAULT_PROVIDER_ID
}

export const GEMINI_MODES = ['auto', 'accept-edits', 'plan'] as const
export type GeminiMode = (typeof GEMINI_MODES)[number]
export const geminiModeSchema = v.picklist(GEMINI_MODES)

const providerCheckStateSchema = v.picklist(['checking', 'ready', 'signed-out', 'unavailable'])
export type ProviderCheckState = v.InferOutput<typeof providerCheckStateSchema>

export const providerCheckEntrySchema = v.object({
  id: agentProviderIdSchema,
  state: providerCheckStateSchema,
  detail: v.optional(v.string()),
  version: v.optional(v.string())
})
export type ProviderCheckEntry = v.InferOutput<typeof providerCheckEntrySchema>

export const providersCheckStatusSchema = v.object({
  state: v.picklist(['checking', 'ok', 'unavailable']),
  providers: v.array(providerCheckEntrySchema),
  anyReady: v.boolean()
})
export type ProvidersCheckStatus = v.InferOutput<typeof providersCheckStatusSchema>

export const efforts = ['low', 'medium', 'high', 'xhigh', 'max'] as const

export const capabilityProfileSchema = v.picklist(['read-only', 'edit', 'full'])
export type CapabilityProfile = v.InferOutput<typeof capabilityProfileSchema>

export const providerAuthStatusSchema = v.picklist(['signed-in', 'signed-out', 'unavailable', 'unknown'])
export type ProviderAuthStatus = v.InferOutput<typeof providerAuthStatusSchema>

export const turnFailureReasonSchema = v.picklist([
  'not-installed',
  'signed-out',
  'offline',
  'rate-limited',
  'session-not-found',
  'permission-required',
  'invalid-result',
  'invalid-input',
  'timeout',
  'canceled',
  'failed',
  'unclear'
])
export type TurnFailureReason = v.InferOutput<typeof turnFailureReasonSchema>

const nonEmptyText = v.pipe(v.string(), v.trim(), v.nonEmpty())

export const turnDecisionSchema = v.union([
  v.object({ kind: v.literal('reply'), body: nonEmptyText }),
  v.object({ kind: v.literal('no_reply') }),
  v.strictObject({ kind: v.literal('delegate'), target: nonEmptyText, body: nonEmptyText }),
  v.strictObject({
    kind: v.literal('delegate'),
    targets: v.pipe(
      v.array(nonEmptyText),
      v.minLength(2),
      v.maxLength(99),
      v.check((rows) => new Set(rows).size === rows.length)
    ),
    body: nonEmptyText
  }),
  v.object({ kind: v.literal('request_human'), body: nonEmptyText })
])
export type TurnDecision = v.InferOutput<typeof turnDecisionSchema>

export const managedInboxTools = ['get_inbox_info', 'list_agents', 'read_thread', 'send_message'] as const
const managedMcp = v.strictObject({ handle: v.pipe(v.string(), v.regex(/^[a-f0-9]{64}$/)) })
const turnSessionSchema = v.strictObject({ kind: v.picklist(['new', 'resume']), id: sessionIdSchema })

export const turnInputSchema = v.strictObject({
  managedMcp: v.optional(managedMcp),
  cwd: v.custom<AbsolutePath>((value) => typeof value === 'string' && /^(?:[A-Za-z]:[\\/]|\/|\\\\)/.test(value)),
  threadId: nonEmptyText,
  agentId: nonEmptyText,
  deliveryId: nonEmptyText,
  runId: nonEmptyText,
  session: turnSessionSchema,
  prompt: v.pipe(v.string(), v.nonEmpty()),
  capabilityProfile: capabilityProfileSchema,
  model: v.optional(v.pipe(v.string(), v.regex(/^[a-zA-Z0-9][a-zA-Z0-9._:-]{0,127}$/))),
  effort: v.optional(v.picklist(efforts)),
  // Die Datei für `--mcp-config` mit dem Studio-Werkzeug (design-studio/24); ohne bleiben alle MCP-Werkzeuge gesperrt.
  studioMcpConfig: v.optional(
    v.custom<AbsolutePath>((value) => typeof value === 'string' && /^(?:[A-Za-z]:[\\/]|\/)[^\n]*\.json$/.test(value))
  ),
  // Zeitpunkt in Millisekunden seit 1970.
  deadline: v.pipe(v.number(), v.integer(), v.minValue(0))
})
export type TurnInput = v.InferOutput<typeof turnInputSchema>

const countedTokens = v.pipe(v.number(), v.integer(), v.minValue(0))

export const turnEventSchema = v.variant('kind', [
  v.object({ kind: v.literal('started') }),
  v.object({ kind: v.literal('session-bound'), sessionId: sessionIdSchema }),
  v.object({ kind: v.literal('text-delta'), text: v.string() }),
  v.object({ kind: v.literal('permission-required') }),
  v.object({
    kind: v.literal('usage'),
    inputTokens: countedTokens,
    outputTokens: countedTokens
  }),
  v.object({ kind: v.literal('result'), decision: turnDecisionSchema }),
  v.object({ kind: v.literal('failure'), reason: turnFailureReasonSchema })
])
export type TurnEvent = v.InferOutput<typeof turnEventSchema>
