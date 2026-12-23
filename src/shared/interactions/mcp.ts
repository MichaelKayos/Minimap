/**
 * Der MCP-Server `minimap-interactions` (Q6, Q22, vertrag.md, Kernwerkzeuge):
 * Name, die acht Kernwerkzeuge, die drei des Katalogs (13), get_docs (14) und define_component (59), ihre Eingaben als Valibot-Schemas, die Datei
 * für `--mcp-config`, die Schalter für `claude` und die Nachrichten zwischen
 * dem MCP-Prozess und dem Gateway im Hauptprozess. Rein, ohne Dateisystem.
 *
 * Die Autorität ist die Verbindung, über die der MCP-Prozess sein Token einmal
 * eingelöst hat (Studio-Muster); keine Eingabe trägt Identität. Abweisungen
 * an der Pipe tragen nur Gründe aus `INTERACTION_REASONS`.
 */
import * as v from 'valibot'
import { redeemEntries } from '../mcp-pipe'
import { counterSchema, cursorSchema, interactionIdSchema, localIdSchema, requestKeySchema } from './ids'
import { closeInputSchema, createFrameSchema, INTERACTION_STATES, reviseInputSchema, waitMsSchema } from './interaction'
import { publicationReportSchema } from './publication-report'
import { INPUT_RULES, INTERACTION_REASONS } from './reasons'
import { TEMPLATE_GOALS, TEMPLATE_SCOPES } from './templates/template'
import { DOC_PATHS } from './docs/paths'
import { componentDefinitionSchema } from './components/definition'

/** Was list_templates und get_template lesen: Vorlagen (Standard) oder Definitionen eigener Komponenten (59). */
const CATALOG_KINDS = ['template', 'component'] as const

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
  'close_interaction',
  // Der Katalog der Standardvorlagen (agent-driven-interactions/13, Q43, Q90): angehängt, damit die Kernwerkzeuge
  // ihre Stellen behalten.
  'list_templates',
  'get_template',
  'create_from_template',
  // Dokumentation und Skill (agent-driven-interactions/14, Q70): angehängt wie der Katalog.
  'get_docs',
  // Eigene Komponenten prüfen und speichern (agent-driven-interactions/59, E12, Q90): angehängt wie der Katalog.
  'define_component'
] as const

export type InteractionTool = (typeof INTERACTION_TOOLS)[number]

export const isInteractionTool = (name: string): name is InteractionTool =>
  INTERACTION_TOOLS.some((tool) => tool === name)

/** Die Namen, wie Claude sie im init meldet und `--allowedTools` sie erwartet. */
export const INTERACTION_TOOL_NAMES: readonly string[] = INTERACTION_TOOLS.map(
  (tool) => `mcp__${INTERACTIONS_SERVER}__${tool}`
)

/** Variablen, über die der MCP-Prozess Pipe und Token erfährt. Das Token löscht er nach dem Einlösen. */
export const INTERACTIONS_PIPE_VARIABLE = 'MINIMAP_INTERACTIONS_PIPE'
export const INTERACTIONS_TOKEN_VARIABLE = 'MINIMAP_INTERACTIONS_TOKEN'
/**
 * Gesetzt (`1`), wenn der Nutzer den Skill `minimap-interactions` eingeschaltet hat (Ticket 14, Q49): Dann nennt die
 * Anweisung des Servers ihn. Kein Geheimnis, keine Datei, kein Hook; ausgeschaltet fehlt die Variable.
 */
export const INTERACTIONS_SKILL_VARIABLE = 'MINIMAP_INTERACTIONS_SKILL'

/** Wie `claude` den MCP-Prozess startet. */
interface InteractionsServerCommand {
  command: string
  args: readonly string[]
  env: Readonly<Record<string, string>>
}

/** Die MCP-Server eines Laufs: genau dieser eine Eintrag, das Token nur in `env`. */
export type InteractionsMcpServers = Readonly<
  Record<string, { type: 'stdio'; command: string; args: string[]; env: Record<string, string> }>
>

/** Der Eintrag des Servers für einen Lauf, mit Pipe und Token. */
export function interactionsMcpServers(
  server: InteractionsServerCommand,
  pipe: string,
  token: string,
  /** `skill`: Der Skill ist eingeschaltet (Ticket 14); ohne Angabe aus. */
  options: { skill?: boolean } = {}
): InteractionsMcpServers {
  const entry = {
    type: 'stdio' as const,
    command: server.command,
    args: [...server.args],
    env: {
      ...server.env,
      [INTERACTIONS_PIPE_VARIABLE]: pipe,
      [INTERACTIONS_TOKEN_VARIABLE]: token,
      ...(options.skill && { [INTERACTIONS_SKILL_VARIABLE]: '1' })
    }
  }
  return { [INTERACTIONS_SERVER]: entry }
}

/** Der Inhalt der Datei für `--mcp-config`: nur dieser Server, das Token nur in `env`. */
export function interactionsMcpConfig(servers: InteractionsMcpServers): string {
  return `${JSON.stringify({ mcpServers: servers }, null, 2)}\n`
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
  close_interaction: closeInputSchema,
  list_templates: v.strictObject({
    query: v.optional(v.pipe(v.string(), v.maxLength(200))),
    goal: v.optional(v.picklist(TEMPLATE_GOALS)),
    scope: v.optional(v.picklist(TEMPLATE_SCOPES)),
    majorVersion: v.optional(counterSchema),
    kind: v.optional(v.picklist(CATALOG_KINDS))
  }),
  get_template: v.strictObject({
    id: localIdSchema,
    version: counterSchema,
    kind: v.optional(v.picklist(CATALOG_KINDS))
  }),
  create_from_template: v.strictObject({
    requestKey: requestKeySchema,
    id: localIdSchema,
    version: counterSchema,
    data: v.optional(v.record(v.string(), v.unknown())),
    waitMs: v.optional(waitMsSchema)
  }),
  get_docs: v.strictObject({ path: v.optional(v.picklist(DOC_PATHS)), majorVersion: v.optional(counterSchema) }),
  define_component: v.strictObject({
    requestKey: requestKeySchema,
    action: v.picklist(['validate', 'save']),
    definition: componentDefinitionSchema
  })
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
  call('close_interaction'),
  call('list_templates'),
  call('get_template'),
  call('create_from_template'),
  call('get_docs'),
  call('define_component')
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
    path: v.optional(v.pipe(v.string(), v.maxLength(1000))),
    rule: v.optional(v.picklist(INPUT_RULES)),
    check: v.optional(publicationReportSchema)
  })
])

export type InteractionPipeReply = v.InferOutput<typeof interactionPipeReplySchema>
