/**
 * Der Werkzeugsatz „extensions“ für Agenten (erweiterungen/17, Q35, Q36, Architektur §10): Namen, Eingaben als
 * Valibot-Schemas, Gründe als geschlossene Menge, die Datei für `--mcp-config`, die Schalter für `claude` und die
 * Nachrichten zwischen MCP-Prozess und Gateway. Rein, ohne Dateisystem.
 *
 * Der Server bekommt den Ordner der einen Erweiterung, die Vorlage und die Datei seines Grants über seine Umgebung,
 * nie über eine Eingabe: Ein Werkzeug nennt keinen Pfad. Ohne App arbeiten `scaffold_extension`,
 * `validate_manifest`, `build_extension`, `describe_api` und `list_events`; `reload_extension` und
 * `extension_status` fragen über das Gateway den Kern.
 */
import * as v from 'valibot'
import type { AbsolutePath } from '../brands'
import { cliName } from '../contract/values'

/** Der Name des MCP-Servers in der Konfiguration und im Werkzeugnamen. */
const EXTENSION_TOOLS_SERVER = 'extensions'

export const EXTENSION_TOOL_NAMES = [
  'scaffold_extension',
  'validate_manifest',
  'build_extension',
  'reload_extension',
  'extension_status',
  'describe_api',
  'list_events'
] as const
export type ExtensionToolName = (typeof EXTENSION_TOOL_NAMES)[number]

/**
 * Warum ein Werkzeug nichts tat, als Wort: kein oder ein gesperrter Ordner, ein Ziel außerhalb nach dem Auflösen von
 * Links, ein Gerüst ist schon da, die Vorlage fehlt, `extension.json` fehlt oder ist kein JSON oder kein gültiges
 * Manifest, die Abhängigkeiten der Vorlage fehlen (`npm install` im Ordner), es gibt kein `node` in `PATH`, der Bau scheiterte oder lieferte die
 * Bündel des Manifests nicht, die App läuft nicht, das Gateway kennt den Grant nicht, der Ordner ist kein
 * Entwicklungsordner, die Liste der App kennt die Erweiterung nicht, die Eingabe passt nicht, das Werkzeug gibt es
 * nicht, oder sonst ein Fehler.
 */
const EXTENSION_TOOL_REASONS = [
  'no-folder',
  'blocked',
  'outside',
  'exists',
  'no-template',
  'missing',
  'not-json',
  'invalid-manifest',
  'dependencies-missing',
  'node-missing',
  'build-failed',
  'no-bundle',
  'app-not-running',
  'not-granted',
  'not-development-folder',
  'not-found',
  'invalid-input',
  'unknown-tool',
  'failed'
] as const
type ExtensionToolReason = (typeof EXTENSION_TOOL_REASONS)[number]

/** Ein Ergebnis: ein Wert oder ein Grund, bei manchen mit Daten dazu (Stellen im Manifest, Ende der Ausgabe). */
export type ExtensionToolAnswer =
  | { readonly ok: true; readonly result: unknown }
  | { readonly reason: ExtensionToolReason; readonly detail?: unknown }

/** Variablen, über die der MCP-Prozess Ordner, Vorlage und die Datei seines Grants erfährt. */
export const EXTENSION_FOLDER_VARIABLE = 'MINIMAP_EXTENSION_FOLDER'
export const EXTENSION_TEMPLATE_VARIABLE = 'MINIMAP_EXTENSION_TEMPLATE'
export const EXTENSION_GRANT_VARIABLE = 'MINIMAP_EXTENSION_GRANT'

/** So heißen die Werkzeuge für `--allowedTools`. */
const ALLOWED_TOOLS = EXTENSION_TOOL_NAMES.map((name) => `mcp__${EXTENSION_TOOLS_SERVER}__${name}`)

/** Wie `claude` den MCP-Prozess startet (`StudioServerCommand`, mit der Vorlage in `env`). */
interface ServerCommand {
  command: string
  args: readonly string[]
  env: Readonly<Record<string, string>>
}

/** Der Inhalt der Datei für `--mcp-config`: nur der Server „extensions“, mit Ordner und Grant in `env`. */
export function extensionToolsMcpConfig(server: ServerCommand, folder: string, grant: string): string {
  const config = {
    mcpServers: {
      [EXTENSION_TOOLS_SERVER]: {
        type: 'stdio',
        command: server.command,
        args: server.args,
        env: { ...server.env, [EXTENSION_FOLDER_VARIABLE]: folder, [EXTENSION_GRANT_VARIABLE]: grant }
      }
    }
  }
  return `${JSON.stringify(config, null, 2)}\n`
}

/**
 * Die Schalter für den ersten Start einer Session mit dem Werkzeugsatz: nur dieser Server, nur seine Werkzeuge, wie
 * beim Server „studio“. Die Konfiguration von Claude Code bleibt unberührt; beim Fortsetzen gelten die gespeicherten.
 */
export function extensionToolsStartArguments(configPath: string): string[] {
  return ['--mcp-config', configPath, '--strict-mcp-config', '--allowedTools', ...ALLOWED_TOOLS]
}

/** Welche Erweiterung eine Session baut: ihre Kennung und ihr Ort (`.minimap/extensions/` oder Nutzerdaten). */
export const extensionTarget = v.object({
  id: cliName,
  place: v.picklist(['folder', 'user'])
})
export type ExtensionTarget = v.InferOutput<typeof extensionTarget>

/** Gibt einer Session, die `target` baut, die Datei für `--mcp-config`; ohne Server `undefined`. */
export interface ExtensionToolsStart {
  start(environment: AbsolutePath, target: ExtensionTarget): Promise<{ config: string } | undefined>
}

/** Die Eingaben der Werkzeuge; keines nimmt einen Pfad. */
export const toolInputs: Readonly<Record<ExtensionToolName, v.GenericSchema>> = {
  scaffold_extension: v.strictObject({
    name: v.optional(v.pipe(v.string(), v.nonEmpty(), v.maxLength(200)))
  }),
  validate_manifest: v.strictObject({}),
  build_extension: v.strictObject({}),
  reload_extension: v.strictObject({}),
  extension_status: v.strictObject({}),
  describe_api: v.strictObject({}),
  list_events: v.strictObject({})
}

/** Was jedes Werkzeug tut, für `tools/list`. */
export const toolDescriptions: Readonly<Record<ExtensionToolName, string>> = {
  scaffold_extension:
    'Creates the skeleton of your Minimap extension from the template in your extension folder. Optional name.',
  validate_manifest: 'Checks extension.json in your extension folder; returns the paths of fields that do not fit.',
  build_extension:
    'Builds the ESM bundles with the template build in your extension folder (run npm install there first).',
  reload_extension: 'Reloads your extension in the running Minimap app; only in the development folder.',
  extension_status: 'Returns the load state of your extension in the running Minimap app as words.',
  describe_api:
    'Returns the extension API v1 as extensions use it: per area its methods with signature and refusal reasons.',
  list_events: 'Returns the event catalog: core events and events extensions declare, with payload schemas.'
}

/** Was der MCP-Prozess das Gateway fragt: mit dem Token seines Grants, eine Frage je Verbindung. */
export const gatewayRequestSchema = v.object({
  token: v.pipe(v.string(), v.maxLength(200)),
  op: v.picklist(['status', 'reload', 'events'])
})
export type GatewayRequest = v.InferOutput<typeof gatewayRequestSchema>

export const gatewayReplySchema = v.union([
  v.object({ ok: v.literal(true), result: v.unknown() }),
  v.object({ reason: v.picklist(EXTENSION_TOOL_REASONS) })
])

/** Der Inhalt der Datei eines Grants: wo das Gateway in diesem Lauf lauscht und mit welchem Token. */
export const grantFileSchema = v.object({
  address: v.pipe(v.string(), v.nonEmpty(), v.maxLength(4000)),
  token: v.pipe(v.string(), v.nonEmpty(), v.maxLength(200))
})
