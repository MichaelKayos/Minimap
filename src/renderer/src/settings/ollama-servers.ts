/**
 * Die reinen Teile der MCP-Server im Eintrag „Ollama“ unter Anbieter (ollama-integration/11, G12, G23): ein Entwurf
 * aus den Feldern des Formulars, geprüft mit dem Schema der Einstellung, und die neuen Werte von `ollamaMcpServers`
 * und `ollamaFolderMcpServers`. Argumente und Variablen stehen im Formular je Zeile, ohne Shell und ohne Quoting.
 */
import * as v from 'valibot'
import { mcpServer, type McpServer } from '../../../shared/local-agent/mcp-servers'

export type ServerScope = 'all' | 'folder'

export interface ServerDraft {
  name: string
  scope: ServerScope
  type: McpServer['transport']['type']
  command: string
  /** Ein Argument je Zeile. */
  args: string
  /** `NAME=Wert` je Zeile. */
  env: string
  url: string
}

export const emptyDraft = (scope: ServerScope): ServerDraft => ({
  name: '',
  scope,
  type: 'stdio',
  command: '',
  args: '',
  env: '',
  url: ''
})

export function draftOf(server: McpServer, scope: ServerScope): ServerDraft {
  const { transport } = server
  if (transport.type === 'http') return { ...emptyDraft(scope), name: server.name, type: 'http', url: transport.url }
  const env = Object.entries(transport.env ?? {}).map(([key, value]) => `${key}=${value}`)
  return {
    ...emptyDraft(scope),
    name: server.name,
    command: transport.command,
    args: transport.args.join('\n'),
    env: env.join('\n')
  }
}

const lines = (text: string) => text.split('\n').filter((line) => line.trim() !== '')

/** Die Variablen aus `NAME=Wert` je Zeile; eine Zeile ohne `=` macht den Entwurf ungültig. */
function envOf(text: string): Record<string, string> | undefined {
  const pairs = lines(text).map((line) => {
    const at = line.indexOf('=')
    return at > 0 ? ([line.slice(0, at).trim(), line.slice(at + 1)] as const) : undefined
  })
  return pairs.every((pair) => pair !== undefined) ? Object.fromEntries(pairs) : undefined
}

/** Das Feld des Formulars, das nicht zum Schema passt; eine Variable ohne `=` ist `env`. */
const DRAFT_FIELDS = ['name', 'command', 'args', 'env', 'url'] as const
export type DraftField = (typeof DRAFT_FIELDS)[number]
export type ServerFailure = { reason: 'invalid'; field: DraftField } | { reason: 'duplicate' }

/** Das Feld des ersten Fehlers: `name` oder das Feld unter `transport` (`transport.args.2` ist `args`). */
function fieldOf(issues: readonly v.BaseIssue<unknown>[]): DraftField {
  const [head, key] = (v.getDotPath(issues[0]!) ?? '').split('.')
  const field = head === 'transport' ? key : head
  return DRAFT_FIELDS.find((item) => item === field) ?? 'name'
}

/** Der Server aus dem Entwurf, oder `invalid` mit dem Feld, das nicht zum Schema der Einstellung passt. */
export function serverOf(draft: ServerDraft): { value: McpServer } | Extract<ServerFailure, { reason: 'invalid' }> {
  const name = draft.name.trim()
  let candidate: unknown
  if (draft.type === 'http') candidate = { name, transport: { type: 'http', url: draft.url.trim() } }
  else {
    const env = envOf(draft.env)
    if (!env) return { reason: 'invalid', field: 'env' }
    const transport = { type: 'stdio', command: draft.command.trim(), args: lines(draft.args) }
    candidate = { name, transport: Object.keys(env).length ? { ...transport, env } : transport }
  }
  const read = v.safeParse(mcpServer, candidate)
  return read.success ? { value: read.output } : { reason: 'invalid', field: fieldOf(read.issues) }
}

/** Die Liste mit `server`, an der Stelle von `replacing`, sonst am Ende; ein anderer mit gleichem Namen: `duplicate`. */
export function withServer(
  list: readonly McpServer[],
  server: McpServer,
  replacing?: string
): { value: McpServer[] } | { reason: 'duplicate' } {
  if (list.some((item) => item.name === server.name && item.name !== replacing)) return { reason: 'duplicate' }
  if (replacing === undefined || !list.some((item) => item.name === replacing)) return { value: [...list, server] }
  return { value: list.map((item) => (item.name === replacing ? server : item)) }
}

export const withoutServer = (list: readonly McpServer[], name: string): McpServer[] =>
  list.filter((item) => item.name !== name)

/** Die Server eines Ordners gesetzt; eine leere Liste fällt aus der Einstellung. */
export function withFolderServers(
  folders: Readonly<Record<string, readonly McpServer[]>>,
  folder: string,
  list: readonly McpServer[]
): Record<string, McpServer[]> {
  const next = Object.fromEntries(
    Object.entries(folders)
      .filter(([key]) => key !== folder)
      .map(([key, value]) => [key, [...value]])
  )
  return list.length ? { ...next, [folder]: [...list] } : next
}

/** Ein Server in einer Zeile: Befehl mit Argumenten, oder die URL. */
export const serverSummary = (server: McpServer): string =>
  server.transport.type === 'http'
    ? server.transport.url
    : [server.transport.command, ...server.transport.args].join(' ')
