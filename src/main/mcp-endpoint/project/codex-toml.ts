/**
 * Das Format `.codex/config.toml` von Codex (mcp-server/10, Q11, Q13, ADR 0028): die eigenen Tabellen
 * `[mcp_servers.minimap-extensions]` und `[mcp_servers.minimap-inbox]`, nur Streamable HTTP, ohne Token und ohne Pfad.
 * Codex erweitert keine Variablen in `url`; der Port steht deshalb fest mit dem Wert aus den Einstellungen darin, und
 * ein anderer Port in der Datei ist *abweichend*. Das Token nennt `bearer_token_env_var`, den Ordner
 * `env_http_headers` (Header → Name einer Variable). Codex liest die Datei nur in vertrauten Projekten.
 *
 * Gültig ist, was `smol-toml` liest. Geändert werden nur die Bytes der eigenen Tabellen (`toml-tables.ts`); Kommentare,
 * Leerzeilen, Zeilenenden und fremde Tabellen bleiben. Was der Leser nicht sicher als genau eine eigene Tabelle
 * erkennt (ein eigener Name als gepunkteter Schlüssel, in einer Inline-Tabelle, mit Untertabelle oder als `[[…]]`),
 * ist ungültig, statt zu raten. Jedes Ergebnis wird wieder gelesen: Was danach nicht stimmt, ist ebenso ungültig.
 */
import { parse } from 'smol-toml'
import { childEntry, ROOT_ENTRY } from '../../../shared/brands'
import { MCP_ENDPOINT_HOST, MCP_TOKEN_VARIABLE, mcpServerPath } from '../../../shared/mcp/endpoint'
import {
  PROJECT_SERVERS,
  projectEntries,
  projectEntryName,
  type ProjectEntries,
  type ProjectEntryState,
  type ProjectServerName
} from '../../../shared/mcp/project-setup'
import { stripBom } from '../../../shared/text-shape'
import { isRecord } from '../../../shared/util/as-object'
import type { ProjectFileFormat } from './format'
import { sameJson } from './json-members'
import { tomlTables, type TomlTable } from './toml-tables'

const SERVERS_KEY = 'mcp_servers'

/** Der eigene Eintrag eines Servers, wie Codex ihn liest (Kriterium 1 von 10). */
export function codexEntry(server: ProjectServerName, port: number): Record<string, unknown> {
  return {
    url: `http://${MCP_ENDPOINT_HOST}:${port}${mcpServerPath(server)}`,
    bearer_token_env_var: MCP_TOKEN_VARIABLE,
    env_http_headers: { 'X-Minimap-Folder': 'PWD' }
  }
}

/** Die eigene Tabelle als Text, in den Zeilenenden der Datei. */
function tableText(server: ProjectServerName, port: number, newline: string): string {
  const entry = codexEntry(server, port)
  return [
    `[${SERVERS_KEY}.${projectEntryName(server)}]`,
    `url = ${JSON.stringify(entry['url'])}`,
    `bearer_token_env_var = ${JSON.stringify(MCP_TOKEN_VARIABLE)}`,
    'env_http_headers = { "X-Minimap-Folder" = "PWD" }',
    ''
  ].join(newline)
}

function parsedToml(text: string): Record<string, unknown> | undefined {
  try {
    return parse(stripBom(text))
  } catch {
    return undefined
  }
}

type OwnTable = { value: unknown; table: TomlTable }

interface CodexDocument {
  /** Je eigenem Server sein Wert und seine Tabelle im Text, wenn er da ist. */
  own: Map<ProjectServerName, OwnTable>
}

const samePath = (path: readonly string[] | undefined, server: ProjectServerName): boolean =>
  path?.length === 2 && path[0] === SERVERS_KEY && path[1] === projectEntryName(server)

/** Ein Kopf, der zu einem eigenen Server gehört oder gehören könnte: genau er, darunter oder unlesbar. */
const touches = (table: TomlTable, server: ProjectServerName): boolean =>
  table.path === undefined || (table.path[0] === SERVERS_KEY && table.path[1] === projectEntryName(server))

/** Der eigene Server im Dokument: seine eine Tabelle, `null` ohne ihn, `undefined`, wenn er keine eigene Tabelle ist. */
function ownTable(
  servers: Record<string, unknown> | undefined,
  tables: readonly TomlTable[],
  server: ProjectServerName
): OwnTable | null | undefined {
  const found = tables.filter((table) => touches(table, server))
  const name = projectEntryName(server)
  if (!servers || !Object.hasOwn(servers, name))
    return found.some((table) => table.path !== undefined) ? undefined : null
  const [table] = found
  return found.length === 1 && table && !table.array && samePath(table.path, server)
    ? { value: servers[name], table }
    : undefined
}

/** Der Text als Dokument; ungültig auch, wenn ein eigener Name nicht genau eine eigene Tabelle ist. */
function documentOf(text: string): CodexDocument | undefined {
  const parsed = parsedToml(text)
  const servers = parsed?.[SERVERS_KEY]
  if (!parsed || (servers !== undefined && !isRecord(servers))) return undefined
  const tables = tomlTables(text)
  const own: CodexDocument['own'] = new Map()
  for (const server of PROJECT_SERVERS) {
    const found = ownTable(servers, tables, server)
    if (found === undefined) return undefined
    if (found) own.set(server, found)
  }
  return { own }
}

function statesOf(document: CodexDocument, port: number): ProjectEntries {
  return projectEntries((server): ProjectEntryState => {
    const found = document.own.get(server)
    if (!found) return 'missing'
    return sameJson(found.value, codexEntry(server, port)) ? 'configured' : 'modified'
  })
}

const newlineOf = (text: string): string => (text.includes('\r\n') ? '\r\n' : '\n')

/** Eine neue Datei mit nur den eigenen Tabellen, durch eine Leerzeile getrennt. */
const newFile = (port: number): string => PROJECT_SERVERS.map((server) => tableText(server, port, '\n')).join('\n')

/** Hängt eine Tabelle an: nach dem Zeilenende der letzten Zeile und einer Leerzeile. */
function append(text: string, table: string, newline: string): string {
  if (text === '') return table
  const ended = text.endsWith('\n') ? text : text + newline
  return ended + newline + table
}

/** Nimmt die Bytes der Tabelle heraus und mit ihr eine Leerzeile direkt davor, wenn da eine steht. */
function cut(text: string, table: TomlTable): string {
  const before = text.slice(0, table.start)
  const blank = /(^|\n)(\r?\n)$/.exec(before)
  const start = blank ? table.start - blank[2]!.length : table.start
  return text.slice(0, start) + text.slice(table.end)
}

/** Der Text ist gültig und zeigt genau die erwarteten Zustände; sonst `undefined`. */
function checked(text: string, port: number, expected: ProjectEntryState): string | undefined {
  const document = documentOf(text)
  if (!document) return undefined
  return Object.values(statesOf(document, port)).every((state) => state === expected) ? text : undefined
}

function setUp(text: string, port: number): string | undefined {
  const newline = newlineOf(text)
  let current = text
  for (const server of PROJECT_SERVERS) {
    const document = documentOf(current)
    if (!document) return undefined
    const found = document.own.get(server)
    if (found && sameJson(found.value, codexEntry(server, port))) continue
    const table = tableText(server, port, newline)
    current = found
      ? current.slice(0, found.table.start) + table + current.slice(found.table.end)
      : append(current, table, newline)
  }
  return checked(current, port, 'configured')
}

function remove(text: string): string | undefined {
  let current = text
  for (const server of PROJECT_SERVERS) {
    const found = documentOf(current)?.own.get(server)
    if (found) current = cut(current, found.table)
  }
  return checked(current, 0, 'missing')
}

export const codexTomlFormat: ProjectFileFormat = {
  file: '.codex/config.toml',
  entry: childEntry(ROOT_ENTRY, '.codex', 'config.toml'),
  folder: childEntry(ROOT_ENTRY, '.codex'),
  entries(text, { port }) {
    if (text === undefined) return projectEntries(() => 'missing')
    const document = documentOf(text)
    return document && statesOf(document, port)
  },
  setUp: (text, { port }) => (text === undefined ? newFile(port) : setUp(text, port)),
  remove
}
