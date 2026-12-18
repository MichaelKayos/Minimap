/**
 * Der MCP-Server `minimap-interactions` (Q6, Q22, vertrag.md, Kernwerkzeuge):
 * Name, die acht Kernwerkzeuge, ihre Eingaben als Valibot-Schemas, die Datei
 * für `--mcp-config`, die Schalter für `claude` und die Nachrichten zwischen
 * dem MCP-Prozess und dem Gateway im Hauptprozess. Rein, ohne Dateisystem.
 *
 * Die Autorität ist die Verbindung, über die der MCP-Prozess sein Token einmal
 * eingelöst hat (Studio-Muster); keine Eingabe trägt Identität. Abweisungen
 * an der Pipe tragen nur Gründe aus `INTERACTION_REASONS`.
 */
import * as v from 'valibot'
import { redeemEntries } from '../mcp-pipe'
import { counterSchema, cursorSchema, interactionIdSchema } from './ids'
import { closeInputSchema, createFrameSchema, INTERACTION_STATES, reviseInputSchema, waitMsSchema } from './interaction'
import { INTERACTION_REASONS } from './reasons'

/** Der Name des Servers in der Konfiguration und im Werkzeugnamen; Claude nennt die Werkzeuge `mcp__<Server>__<Werkzeug>`. */
export const INTERACTIONS_SERVER = 'minimap-interactions'

export const INTERACTION_TOOLS = [
  'get_capabilities',
  'create_interaction',
  'update_interaction',
  'wait_for_response',
  'get_response',
  'get_state',
  'list_interactions',
  'close_interaction'
] as const

export type InteractionTool = (typeof INTERACTION_TOOLS)[number]

export const isInteractionTool = (name: string): name is InteractionTool =>
  INTERACTION_TOOLS.some((tool) => tool === name)

/** Die acht Namen, wie Claude sie im init meldet und `--allowedTools` sie erwartet. */
export const INTERACTION_TOOL_NAMES: readonly string[] = INTERACTION_TOOLS.map(
  (tool) => `mcp__${INTERACTIONS_SERVER}__${tool}`
)

/** Variablen, über die der MCP-Prozess Pipe und Token erfährt. Das Token löscht er nach dem Einlösen. */
export const INTERACTIONS_PIPE_VARIABLE = 'MINIMAP_INTERACTIONS_PIPE'
export const INTERACTIONS_TOKEN_VARIABLE = 'MINIMAP_INTERACTIONS_TOKEN'

/** Wie `claude` den MCP-Prozess startet. */
interface InteractionsServerCommand {
  command: string
  args: readonly string[]
  env: Readonly<Record<string, string>>
}

/** Der Inhalt der Datei für `--mcp-config`: nur dieser Server, das Token nur in `env`. */
export function interactionsMcpConfig(server: InteractionsServerCommand, pipe: string, token: string): string {
  const entry = {
    type: 'stdio',
    command: server.command,
    args: [...server.args],
    env: { ...server.env, [INTERACTIONS_PIPE_VARIABLE]: pipe, [INTERACTIONS_TOKEN_VARIABLE]: token }
  }
  return `${JSON.stringify({ mcpServers: { [INTERACTIONS_SERVER]: entry } }, null, 2)}\n`
}

/** Die Schalter für einen Lauf mit Interaktionen: diese Datei und genau die acht Werkzeuge. `--strict-mcp-config` bleibt. */
export function interactionsStartArguments(configPath: string): string[] {
  return ['--mcp-config', configPath, '--allowedTools', ...INTERACTION_TOOL_NAMES]
}

/** Die Eingabe je Werkzeug, äußerer Rahmen; Inhalt und Nutzschema prüft danach der Vertrag aus 01. */
export const interactionInputSchemas = {
  get_capabilities: v.strictObject({ majorVersion: v.optional(counterSchema) }),
  create_interaction: createFrameSchema,
  update_interaction: reviseInputSchema,
  wait_for_response: v.strictObject({
    interactionId: interactionIdSchema,
    afterSequence: cursorSchema,
    waitMs: v.optional(waitMsSchema)
  }),
  get_response: v.strictObject({
    interactionId: interactionIdSchema,
    afterSequence: cursorSchema,
    ackThrough: v.optional(cursorSchema)
  }),
  get_state: v.strictObject({ interactionId: interactionIdSchema, version: v.optional(counterSchema) }),
  list_interactions: v.strictObject({
    state: v.optional(v.picklist(INTERACTION_STATES)),
    cursor: v.optional(v.pipe(v.string(), v.maxLength(64)))
  }),
  close_interaction: closeInputSchema
} as const satisfies Record<InteractionTool, v.GenericSchema>

export type InteractionInput<T extends InteractionTool> = v.InferOutput<(typeof interactionInputSchemas)[T]>

const call = <T extends InteractionTool>(tool: T) =>
  v.object({ tool: v.literal(tool), input: interactionInputSchemas[tool] })

/** Ein Werkzeugaufruf: Werkzeug und seine Eingabe. */
export const interactionRequestSchema = v.variant('tool', [
  call('get_capabilities'),
  call('create_interaction'),
  call('update_interaction'),
  call('wait_for_response'),
  call('get_response'),
  call('get_state'),
  call('list_interactions'),
  call('close_interaction')
])

export type InteractionRequest = v.InferOutput<typeof interactionRequestSchema>

const pipeId = v.pipe(v.number(), v.safeInteger(), v.minValue(1))

/** Die Nachrichten des MCP-Prozesses an das Gateway, eine je Zeile. `cancel` bricht den Aufruf `call` ab. */
export const interactionPipeRequestSchema = v.variant('op', [
  v.strictObject({ id: pipeId, ...redeemEntries }),
  v.strictObject({ id: pipeId, op: v.literal('call'), tool: v.picklist(INTERACTION_TOOLS), input: v.unknown() }),
  v.strictObject({ id: pipeId, op: v.literal('cancel'), call: pipeId })
])

/** Die Antwort des Gateways; `id` wie in der Anfrage, `null` bei einer unlesbaren Zeile. */
export const interactionPipeReplySchema = v.union([
  v.strictObject({ id: v.nullable(pipeId), value: v.record(v.string(), v.unknown()) }),
  v.strictObject({
    id: v.nullable(pipeId),
    reason: v.picklist(INTERACTION_REASONS),
    path: v.optional(v.pipe(v.string(), v.maxLength(1000)))
  })
])

export type InteractionPipeReply = v.InferOutput<typeof interactionPipeReplySchema>
