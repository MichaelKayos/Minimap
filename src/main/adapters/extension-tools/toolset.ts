/**
 * Der Werkzeugsatz „extensions“ für beide Wege (erweiterungen/17, mcp-server/04): die Beschreibung der Werkzeuge für
 * `tools/list` und was jedes tut. Der stdio-Prozess (`./server-run.ts`) und der Server am MCP-Endpunkt
 * (`./http-server.ts`) teilen diese eine Quelle; sie unterscheiden sich nur darin, woher der Ordner der einen
 * Erweiterung kommt und wie sie den Kern fragen (`ExtensionToolsContext.ask`).
 *
 * Reihenfolge der Prüfung wie bisher über stdio: unbekanntes Werkzeug, Eingabe nach dem Schema, dann der Ordner.
 */
import * as v from 'valibot'
import { toJsonSchema } from '@valibot/to-json-schema'
import {
  coreEventCatalog,
  describeApi,
  eventDescriptions,
  ownEventCatalog,
  type EventDescription
} from '../../../shared/extension-tools/catalog'
import { eventsSinceInput, type EventsSinceQuery } from '../../../shared/extension-tools/events-since'
import { sinceFits } from '../../../shared/extension-tools/events-since-page'
import {
  EXTENSION_TOOL_NAMES,
  toolDescriptions,
  toolInputs,
  type ExtensionToolAnswer,
  type ExtensionToolName,
  type GatewayRequest
} from '../../../shared/extension-tools/tools'
import type { McpTool } from '../../../shared/mcp/stdio-server'
import { isRecord } from '../../../shared/util/as-object'
import { build, manifestIn, scaffold, validate, type RunBuild } from './offline'

/** Name des Servers in `serverInfo`, auf beiden Wegen gleich. */
export const EXTENSION_TOOLS_SERVER_NAME = 'minimap-extensions'

/** Die Werkzeuge mit Eingabe-Schema, wie `tools/list` sie nennt; eine Liste für stdio und HTTP. */
export const extensionToolList: readonly McpTool[] = EXTENSION_TOOL_NAMES.map((name) => ({
  name,
  description: toolDescriptions[name],
  inputSchema: toJsonSchema(toolInputs[name], { errorMode: 'ignore' })
}))

const isTool = (name: string): name is ExtensionToolName => (EXTENSION_TOOL_NAMES as readonly string[]).includes(name)

/**
 * Fragt den Kern (`status`, `reload`, `events`, `since` mit der Eingabe von `events_since`): über stdio durch das
 * Gateway, am Endpunkt direkt.
 */
export type AskApp = (op: GatewayRequest['op'], since?: EventsSinceQuery) => Promise<ExtensionToolAnswer>

/** Was ein Aufruf vom Weg bekommt: den aufgelösten Ordner der einen Erweiterung (oder den Grund), Vorlage, Kern. */
interface ExtensionToolsContext {
  /** Erst gefragt, wenn Werkzeug und Eingabe passen. */
  place(): Promise<{ folder: string } | Extract<ExtensionToolAnswer, { reason: string }>>
  template: string | undefined
  ask: AskApp
  /** Nur im Test ersetzt. */
  run?: RunBuild | undefined
}

interface ToolContext {
  folder: string
  template: string | undefined
  ask: AskApp
  run: RunBuild | undefined
}

/** Kern, eigenes Manifest und, wenn die App antwortet, die laufenden Erweiterungen; jedes Ereignis einmal. */
async function events(context: ToolContext): Promise<ExtensionToolAnswer> {
  const own = await manifestIn(context.folder)
  const running = await context.ask('events')
  const fromApp = 'ok' in running ? v.safeParse(eventDescriptions, running.result) : undefined
  const listed: EventDescription[] = [
    ...coreEventCatalog(),
    ...('manifest' in own ? ownEventCatalog([own.manifest]) : []),
    ...(fromApp?.success ? fromApp.output : [])
  ]
  const unique = [...new Map(listed.map((event) => [event.name, event])).values()]
  return { ok: true, result: { events: unique, app: 'ok' in running ? 'running' : running.reason } }
}

/** Nachlesen im Journal (architecture/126): Ein Filter, der zu einem genannten Namen nicht passt, fragt nicht. */
async function since(context: ToolContext, input: unknown): Promise<ExtensionToolAnswer> {
  const query = v.safeParse(eventsSinceInput, input)
  if (!query.success || !sinceFits(query.output)) return { reason: 'invalid-input' }
  return context.ask('since', query.output)
}

const nameOf = (input: unknown): string | undefined =>
  isRecord(input) && typeof input['name'] === 'string' ? input['name'] : undefined

/** Je Werkzeug, was es tut; die Eingabe ist schon nach seinem Schema geprüft. */
const handlers: Readonly<
  Record<ExtensionToolName, (context: ToolContext, input: unknown) => Promise<ExtensionToolAnswer>>
> = {
  scaffold_extension: (context, input) => scaffold(context.folder, context.template, nameOf(input)),
  validate_manifest: (context) => validate(context.folder),
  build_extension: (context) => build(context.folder, context.run),
  reload_extension: (context) => context.ask('reload'),
  extension_status: (context) => context.ask('status'),
  describe_api: async () => ({ ok: true, result: describeApi() }),
  list_events: (context) => events(context),
  events_since: since
}

/** Ein Aufruf eines Werkzeugs: ein Wert oder ein Grund aus `EXTENSION_TOOL_REASONS`. */
export async function callExtensionTool(
  tool: string,
  input: unknown,
  context: ExtensionToolsContext
): Promise<ExtensionToolAnswer> {
  if (!isTool(tool)) return { reason: 'unknown-tool' }
  const read = v.safeParse(toolInputs[tool], input)
  if (!read.success) return { reason: 'invalid-input' }
  const place = await context.place()
  if ('reason' in place) return place
  const { template, ask, run } = context
  return handlers[tool]({ folder: place.folder, template, ask, run }, read.output)
}
