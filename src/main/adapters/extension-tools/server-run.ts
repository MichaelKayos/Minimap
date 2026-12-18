/**
 * Der MCP-Prozess „extensions“ (erweiterungen/17, Q35, Q36, Architektur §10): Werkzeuge für einen Agenten, der eine
 * Erweiterung baut. Ordner, Vorlage und Grant kommen aus der Umgebung, die die App in die Datei für `--mcp-config`
 * schrieb; kein Werkzeug nimmt einen Pfad. Er startet keine Session, schreibt in kein Terminal und setzt nie
 * Vertrauen (Q36: nach einem Bau fragt das Fenster neu).
 *
 * `reload_extension`, `extension_status` und die laufenden Erweiterungen in `list_events` fragen über das Gateway
 * den Kern (`./ask-app.ts`); alles andere geht ohne App.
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
import {
  EXTENSION_FOLDER_VARIABLE,
  EXTENSION_GRANT_VARIABLE,
  EXTENSION_TEMPLATE_VARIABLE,
  EXTENSION_TOOL_NAMES,
  toolDescriptions,
  toolInputs,
  type ExtensionToolAnswer,
  type ExtensionToolName
} from '../../../shared/extension-tools/tools'
import { answerMcpLine, type McpTool } from '../../../shared/mcp/stdio-server'
import { isRecord } from '../../../shared/util/as-object'
import { serveMcpLines, type McpLineIo } from '../mcp-lines'
import { askApp } from './ask-app'
import { extensionFolder } from './folder'
import { build, manifestIn, scaffold, validate, type RunBuild } from './offline'

interface ServerIo extends McpLineIo {
  env: Readonly<Record<string, string | undefined>>
  /** Nur im Test ersetzt. */
  run?: RunBuild
}

const tools: McpTool[] = EXTENSION_TOOL_NAMES.map((name) => ({
  name,
  description: toolDescriptions[name],
  inputSchema: toJsonSchema(toolInputs[name], { errorMode: 'ignore' })
}))

const isTool = (name: string): name is ExtensionToolName => (EXTENSION_TOOL_NAMES as readonly string[]).includes(name)

/** Kern, eigenes Manifest und, wenn die App läuft, die laufenden Erweiterungen; jedes Ereignis einmal. */
async function events(folder: string, grant: string | undefined): Promise<ExtensionToolAnswer> {
  const own = await manifestIn(folder)
  const running = await askApp(grant, 'events')
  const fromApp = 'ok' in running ? v.safeParse(eventDescriptions, running.result) : undefined
  const listed: EventDescription[] = [
    ...coreEventCatalog(),
    ...('manifest' in own ? ownEventCatalog([own.manifest]) : []),
    ...(fromApp?.success ? fromApp.output : [])
  ]
  const unique = [...new Map(listed.map((event) => [event.name, event])).values()]
  return { ok: true, result: { events: unique, app: 'ok' in running ? 'running' : running.reason } }
}

/** Was ein Werkzeug vom Server weiß: der aufgelöste Ordner und die Angaben aus der Umgebung. */
interface ToolContext {
  folder: string
  template: string | undefined
  grant: string | undefined
  run: RunBuild | undefined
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
  reload_extension: (context) => askApp(context.grant, 'reload'),
  extension_status: (context) => askApp(context.grant, 'status'),
  describe_api: async () => ({ ok: true, result: describeApi() }),
  list_events: (context) => events(context.folder, context.grant)
}

export async function runExtensionToolsServer(io: ServerIo): Promise<void> {
  const resolved = extensionFolder(io.env[EXTENSION_FOLDER_VARIABLE])
  async function call(tool: string, input: unknown): Promise<ExtensionToolAnswer> {
    if (!isTool(tool)) return { reason: 'unknown-tool' }
    const read = v.safeParse(toolInputs[tool], input)
    if (!read.success) return { reason: 'invalid-input' }
    const place = await resolved
    if ('reason' in place) return place
    const context = {
      folder: place.folder,
      template: io.env[EXTENSION_TEMPLATE_VARIABLE],
      grant: io.env[EXTENSION_GRANT_VARIABLE],
      run: io.run
    }
    return handlers[tool](context, read.output)
  }
  await serveMcpLines(io, (line) => answerMcpLine(line, { name: 'minimap-extensions', tools, call }))
}
