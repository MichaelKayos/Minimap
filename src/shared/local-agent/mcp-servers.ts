/**
 * MCP-Server, die der Nutzer für die eigene Schleife von Ollama einträgt (ollama-integration/11, G12): nur aus
 * Minimaps Einstellungen, nie aus `.mcp.json` oder der Konfiguration von Claude. Je Server Name und Transport, stdio
 * (Befehl mit Argumenten, ohne Shell) oder HTTP (Streamable HTTP). Einstellungen `ollamaMcpServers` (alle Ordner) und
 * `ollamaFolderMcpServers` (je Ordner, G23); Schemas ohne `v.transform`, sie gehen ins Manifest des Vertrags.
 */
import * as v from 'valibot'

/** Längster Name eines Servers; mit dem Werkzeugnamen bleibt der Name für das Modell kurz. */
const MCP_SERVER_NAME_MAX = 32
/** So viele Server je Liste. */
const MCP_SERVERS_MAX = 50

/**
 * Buchstaben und Ziffern, einzeln durch `-` oder `_` getrennt: kein `__` und kein `_` am Ende. So ist der Name vor
 * `__` im Werkzeugnamen eindeutig (`<server>__<werkzeug>`, `foreignToolName`).
 */
const mcpServerName = v.pipe(
  v.string(),
  v.maxLength(MCP_SERVER_NAME_MAX),
  v.regex(/^[A-Za-z0-9]+(?:[-_][A-Za-z0-9]+)*$/)
)

const text = (max: number) => v.pipe(v.string(), v.maxLength(max))

const stdioTransport = v.object({
  type: v.literal('stdio'),
  command: v.pipe(v.string(), v.minLength(1), v.maxLength(4096)),
  args: v.pipe(v.array(text(4096)), v.maxLength(100)),
  env: v.optional(
    v.pipe(v.record(v.pipe(v.string(), v.regex(/^[A-Za-z_][A-Za-z0-9_]*$/)), text(8192)), v.maxEntries(100))
  )
})

const httpTransport = v.object({
  type: v.literal('http'),
  url: v.pipe(v.string(), v.maxLength(2048), v.url(), v.regex(/^[Hh][Tt][Tt][Pp][Ss]?:\/\//))
})

const mcpTransport = v.variant('type', [stdioTransport, httpTransport])

export const mcpServer = v.object({ name: mcpServerName, transport: mcpTransport })
export type McpServer = v.InferOutput<typeof mcpServer>

/**
 * Warum ein fremder MCP-Server nichts lieferte (ollama-integration/11), Teil von `ToolReason`:
 * - `server-unavailable`: Start oder Verbindung scheiterte, auch der Handschlag (`initialize`).
 * - `server-exited`: Der Prozess endete oder die Verbindung schloss, auch mitten im Aufruf.
 * - `aborted`: Der Aufruf wurde abgebrochen.
 * - `timeout`: keine Antwort in der Frist.
 * - `invalid-reply`: Die Antwort passt nicht zum Protokoll. Ein JSON-RPC-Fehler des Servers geht wie `isError` als
 *   gemeldeter Fehler ans Modell.
 */
export const MCP_REASONS = ['server-unavailable', 'server-exited', 'aborted', 'timeout', 'invalid-reply'] as const
export type McpReason = (typeof MCP_REASONS)[number]

export const mcpServerList = v.pipe(v.array(mcpServer), v.maxLength(MCP_SERVERS_MAX))

interface StoredServers {
  ollamaMcpServers: readonly McpServer[]
  ollamaFolderMcpServers: Readonly<Record<string, readonly McpServer[]>>
}

/** Ob `folder` der Ordner `base` ist oder darin liegt, unter Windows auch mit `\`. */
const inside = (folder: string, base: string) =>
  folder === base || folder.startsWith(base + '/') || folder.startsWith(base + '\\')

/**
 * Ob `folder` zum Ordner `key` gehört: der Ordner selbst, darin (ein Worktree im Repo) oder ein Worktree am Ort ab
 * Werk neben ihm (`<Ordner>.worktrees/<Name>`, `worktreeLocation`). Ein eigener Ort aus „Workflow konfigurieren“
 * gehört nicht dazu.
 */
function within(folder: string, key: string): boolean {
  const base = key.replace(/[\\/]+$/, '')
  if (folder === key || inside(folder, base)) return true
  const sibling = `${base}.worktrees`
  return folder !== sibling && inside(folder, sibling)
}

/**
 * Die Server für eine Session in `folder` (G23): die des nächsten eingetragenen Ordners vor denen für alle Ordner;
 * ein Name gilt einmal, der erste zählt.
 */
export function mcpServersFor(values: StoredServers, folder: string): McpServer[] {
  const closest = Object.keys(values.ollamaFolderMcpServers)
    .filter((key) => within(folder, key))
    .sort((one, other) => other.length - one.length)[0]
  const own = closest === undefined ? [] : (values.ollamaFolderMcpServers[closest] ?? [])
  const seen = new Set<string>()
  return [...own, ...values.ollamaMcpServers].filter((server) => !seen.has(server.name) && !!seen.add(server.name))
}
