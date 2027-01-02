import { ACCOUNT_STOPS, CLI_CALL_STOPS, stopReasonOf, type StartRefusal } from './cli-calls/types'
import * as v from 'valibot'
import { sessionServerCommandSchema } from './agent-api/session-server-command'
import { sessionIdSchema, type AbsolutePath } from './brands'
import { limitReport } from './provider-quota'

export const AGENT_PROVIDER_IDS = ['claude', 'gemini'] as const
export type AgentProviderId = (typeof AGENT_PROVIDER_IDS)[number]
export const DEFAULT_PROVIDER_ID: AgentProviderId = 'claude'
export const agentProviderIdSchema = v.picklist(AGENT_PROVIDER_IDS)

/** Fällt bei fehlender oder ungültiger Provider-ID sauber auf den Standardanbieter zurück. */
export function resolveProviderId(value: unknown): AgentProviderId {
  const parsed = v.safeParse(agentProviderIdSchema, value)
  return parsed.success ? parsed.output : DEFAULT_PROVIDER_ID
}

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

export const capabilityProfileSchema = v.picklist(['read-only', 'workspace', 'full'])
/** Der alte Name `edit` heißt seit cli-aufrufe/28 `workspace` (Q10); Gespeichertes damit bleibt lesbar. */
export const renamedCapability = (value: unknown): unknown => (value === 'edit' ? 'workspace' : value)
/** Ein Profil aus gespeicherten Daten, auch mit dem alten Namen `edit`; gelesen ist es `workspace`. */
export const storedCapabilityProfileSchema = v.pipe(
  v.picklist([...capabilityProfileSchema.options, 'edit']),
  v.transform((value) => (value === 'edit' ? 'workspace' : value))
)
export type CapabilityProfile = v.InferOutput<typeof capabilityProfileSchema>
/** Die Rechtestufe aus gespeicherten Daten; `undefined` für einen Wert, den es nicht gibt (workflows/80). */
export function capabilityLevel(value: unknown): CapabilityProfile | undefined {
  const read = v.safeParse(storedCapabilityProfileSchema, value)
  return read.success ? read.output : undefined
}

/** Wie viel ein Profil erlaubt; die eine Rangfolge (cli-aufrufe/51). */
const CAPABILITY_RANK: Readonly<Record<CapabilityProfile, number>> = { 'read-only': 0, workspace: 1, full: 2 }
/** Ob `have` alles erlaubt, was `need` braucht; ein unbekanntes Profil nie. */
export const coversCapability = (have: CapabilityProfile, need: CapabilityProfile): boolean =>
  CAPABILITY_RANK[have] >= CAPABILITY_RANK[need]

export const providerAuthStatusSchema = v.picklist(['signed-in', 'signed-out', 'unavailable', 'unknown'])
export type ProviderAuthStatus = v.InferOutput<typeof providerAuthStatusSchema>

/** Ein Grund des Startdiensts als Grund des Turns (`program-missing` ist `not-installed`), damit er als Wort am Lauf steht (cli-aufrufe/08). */
export const callRefusalReason = (reason: StartRefusal): TurnFailureReason => stopReasonOf(reason)

export const turnFailureReasonSchema = v.picklist([
  'not-installed',
  'signed-out',
  'offline',
  'rate-limited',
  'session-not-found',
  // Ein anderer Prozess schreibt gerade in diese Session; der Turn begann nicht.
  'session-busy',
  'storage',
  'permission-required',
  'invalid-result',
  'invalid-input',
  // Ein lokales Modell (agent-inbox/61): nicht gewählt oder nicht mehr da, oder es kann keine Werkzeuge aufrufen.
  'model-missing',
  'model-without-tools',
  // Der Prompt ist mit der Entscheidung über der Grenze des Agenten-Turns; er wird nicht gekürzt (Entscheidung P6).
  'too-large',
  // Gründe des Startdiensts (cli-aufrufe/08): Der Aufruf ließ sich mit den Abweichungen des Nutzers nicht zusammensetzen.
  ...CLI_CALL_STOPS,
  // Das Konto darf nicht starten (mehrere-konten/04).
  ...ACCOUNT_STOPS,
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
  // Einmalige Aufträge brauchen keinen lokalen Verlauf zum Fortsetzen.
  ephemeral: v.optional(v.literal(true)),
  managedMcp: v.optional(managedMcp),
  cwd: v.custom<AbsolutePath>((value) => typeof value === 'string' && /^(?:[A-Za-z]:[\\/]|\/|\\\\)/.test(value)),
  threadId: nonEmptyText,
  agentId: nonEmptyText,
  deliveryId: nonEmptyText,
  runId: nonEmptyText,
  session: turnSessionSchema,
  prompt: v.pipe(v.string(), v.nonEmpty()),
  capabilityProfile: capabilityProfileSchema,
  model: v.optional(v.pipe(v.string(), v.regex(/^[a-zA-Z0-9][a-zA-Z0-9._:/-]{0,199}$/))),
  effort: v.optional(v.picklist(efforts)),
  // Die Datei für `--mcp-config` mit dem Studio-Werkzeug (design-studio/24); ohne bleiben alle MCP-Werkzeuge gesperrt.
  studioMcpConfig: v.optional(
    v.custom<AbsolutePath>((value) => typeof value === 'string' && /^(?:[A-Za-z]:[\\/]|\/)[^\n]*\.json$/.test(value))
  ),
  // Der Server `minimap` der Agenten-API mit den Variablen der Session, darunter `MINIMAP_AGENT_TOKEN`
  // (agents-actors-and-personas/71). Nur der Turn von Claude Code hängt ihn ein.
  agentApi: v.optional(
    v.strictObject({
      server: sessionServerCommandSchema,
      variables: v.record(v.string(), v.string())
    })
  ),
  // Zeitpunkt in Millisekunden seit 1970.
  deadline: v.pipe(v.number(), v.integer(), v.minValue(0))
})
export type TurnInput = v.InferOutput<typeof turnInputSchema>

const countedTokens = v.pipe(v.number(), v.integer(), v.minValue(0))

/**
 * `limit`: was der Anbieter in diesem Turn über das Limit des Kontos meldete (mehrere-konten/10). `sessionEnded`: Die
 * Session gibt es nach diesem Turn nicht mehr; der nächste beginnt eine neue (agent-inbox/61).
 */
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
  v.object({
    kind: v.literal('result'),
    decision: turnDecisionSchema,
    limit: v.optional(limitReport),
    sessionEnded: v.optional(v.literal(true))
  }),
  v.object({
    kind: v.literal('failure'),
    reason: turnFailureReasonSchema,
    limit: v.optional(limitReport),
    sessionEnded: v.optional(v.literal(true))
  })
])
export type TurnEvent = v.InferOutput<typeof turnEventSchema>
