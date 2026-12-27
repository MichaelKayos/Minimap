/**
 * Optionaler lokaler MCP-Zugang für Terminal-Agenten (M15, Ticket 69; D18, D19, D25, D28, D29,
 * ADR 0029). Rein, ohne Dateisystem: Werkzeugnamen, die Nachrichten zwischen MCP-Prozess und
 * Gateway, die geschlossene Menge der Abweisungen, die Bindung, wie die Oberfläche sie sieht, und
 * der Inhalt der Datei für `--mcp-config`.
 *
 * Der Nutzer aktiviert den Zugang ausdrücklich für genau eine Terminal-Session. Das ergibt ein
 * einmaliges Token; erst wenn der MCP-Prozess es über die Pipe einlöst und seine Herkunft zur
 * Session passt, ist die Bindung verbunden. Danach ist die Verbindung die Autorität, nicht die
 * Eingabe. Rechte erteilt erst eine gewöhnliche Sessionfreigabe am Stand; jede Operation geht
 * über dieselben Werkzeuge und dieselbe zentrale Prüfung wie bei nativen Agenten.
 */
import * as v from 'valibot'
import { isRecord } from '../util/as-object'
import type { AgentCall } from './agent-tools'

/** Der Name des Servers in der Konfiguration. */
const MCP_SERVER = 'minimap-work-contexts'

/** Variablen, über die der MCP-Prozess Pipe und Token erfährt. Das Token löscht er nach dem Einlösen. */
export const MCP_PIPE_VARIABLE = 'MINIMAP_WORK_CONTEXT_PIPE'
export const MCP_TOKEN_VARIABLE = 'MINIMAP_WORK_CONTEXT_TOKEN'

/** So lange gilt ein Token, bis es eingelöst sein muss. */
export const MCP_REDEEM_WINDOW_MS = 15 * 60_000

/** Werkzeugname beim Anbieter → Operation der gemeinsamen Werkzeuge (Ticket 66). */
export const MCP_TOOL_OPERATIONS = {
  list_work_contexts: 'list',
  read_work_context: 'read',
  load_work_context: 'load',
  suggest_work_context_change: 'suggest',
  report_work_context_progress: 'progress',
  work_context_history: 'history'
} as const satisfies Record<string, AgentCall['op']>
export type McpToolName = keyof typeof MCP_TOOL_OPERATIONS

/**
 * Warum das Gateway abweist, bevor der Dienst gefragt wird. `no-token`, `unknown-token`, `replay`
 * (schon eingelöst), `expired` (Frist vorbei), `revoked` (vom Nutzer widerrufen oder durch eine
 * neue Aktivierung ersetzt), `ended` (die Verbindung brach ab), `wrong-environment`, `unverified`
 * (die Herkunft passt nicht zur Session), `not-bound`, `already-bound`, `unknown-tool`, `invalid`;
 * im MCP-Prozess `gateway-unreachable` und `gateway-gone`.
 */
const MCP_REFUSALS = [
  'no-token',
  'unknown-token',
  'replay',
  'expired',
  'revoked',
  'ended',
  'wrong-environment',
  'unverified',
  'not-bound',
  'already-bound',
  'unknown-tool',
  'invalid',
  'gateway-unreachable',
  'gateway-gone'
] as const
export type McpRefusal = (typeof MCP_REFUSALS)[number]

const count = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const text = (max: number) => v.pipe(v.string(), v.maxLength(max))

/** Eine Zeile vom MCP-Prozess an das Gateway: erst einlösen, dann aufrufen. */
export const mcpPipeRequestSchema = v.variant('op', [
  v.strictObject({
    op: v.literal('redeem'),
    id: count,
    token: text(200),
    pid: count,
    ppid: count,
    cwd: text(4096)
  }),
  v.strictObject({ op: v.literal('call'), id: count, tool: text(100), input: v.unknown() })
])

/** Die Antwort des Gateways zur ID: das Ergebnis der Werkzeuge oder eine Abweisung. */
export const mcpPipeReplySchema = v.union([
  v.object({ id: v.nullable(count), reply: v.unknown() }),
  v.object({ id: v.nullable(count), reason: v.picklist(MCP_REFUSALS) })
])

/** Die Eingabe eines MCP-Werkzeugs als Aufruf der gemeinsamen Werkzeuge; `undefined` bei fremdem Namen. */
export function mcpCallOf(tool: string, input: unknown): { op: AgentCall['op'] } | undefined {
  if (!Object.hasOwn(MCP_TOOL_OPERATIONS, tool)) return undefined
  const op = MCP_TOOL_OPERATIONS[tool as McpToolName]
  // Die Operation kommt aus dem Werkzeugnamen; ein `op` in der Eingabe zählt nicht.
  return { ...(isRecord(input) ? input : {}), op }
}

/**
 * Eine Bindung, wie die Oberfläche sie sieht: `waiting` (aktiviert, Token noch nicht eingelöst),
 * `connected` (eingelöst, Herkunft geprüft, Verbindung offen), `ended` (Verbindung abgebrochen),
 * `revoked` (widerrufen oder ersetzt), `expired` (nie eingelöst).
 */
const MCP_BINDING_STATES = ['waiting', 'connected', 'ended', 'revoked', 'expired'] as const
export type McpBindingState = (typeof MCP_BINDING_STATES)[number]

export const mcpBindingSchema = v.object({
  id: v.pipe(v.string(), v.uuid()),
  session: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)),
  state: v.picklist(MCP_BINDING_STATES),
  created: count,
  /** Die Datei für `--mcp-config` in den App-Daten, solange das Token wartet. */
  config: v.optional(v.pipe(v.string(), v.maxLength(4096)))
})
export type McpBinding = v.InferOutput<typeof mcpBindingSchema>

/** Wie ein Programm den MCP-Prozess startet. */
export interface McpServerCommand {
  command: string
  args: string[]
  env: Readonly<Record<string, string>>
}

/** Der Inhalt der Datei für `--mcp-config`: nur dieser Server, Pipe und Token nur in `env`. */
export function workContextMcpConfig(server: McpServerCommand, pipe: string, token: string): string {
  const config = {
    mcpServers: {
      [MCP_SERVER]: {
        type: 'stdio',
        command: server.command,
        args: server.args,
        env: { ...server.env, [MCP_PIPE_VARIABLE]: pipe, [MCP_TOKEN_VARIABLE]: token }
      }
    }
  }
  return `${JSON.stringify(config, null, 2)}\n`
}
