/**
 * Das Format `.mcp.json` von Claude Code (mcp-server/08, Q12, Q13, ADR 0028): die eigenen Einträge unter
 * `mcpServers`, nur HTTP, ohne Token und ohne Pfad. Port, Token und Ordner nennt der Eintrag über Variablen, die
 * Claude Code beim Laden erweitert. Geändert werden nur die Bytes der eigenen Einträge (`json-members.ts`); Einrückung,
 * Reihenfolge, Zeilenenden, eine BOM und fremde Schlüssel bleiben. Eine neue Datei bekommt zwei Leerzeichen und `\n`.
 */
import * as v from 'valibot'
import { childEntry, ROOT_ENTRY } from '../../../shared/brands'
import {
  MCP_ENDPOINT_DEFAULT_PORT,
  MCP_ENDPOINT_HOST,
  MCP_PORT_VARIABLE,
  MCP_TOKEN_VARIABLE,
  mcpServerPath
} from '../../../shared/mcp/endpoint'
import {
  PROJECT_SERVERS,
  projectEntries,
  projectEntryName,
  type ProjectEntryState,
  type ProjectServerName
} from '../../../shared/mcp/project-setup'
import { isRecord } from '../../../shared/util/as-object'
import { parsedJson } from '../../../shared/workflow/repo-config'
import type { ProjectFileFormat } from './format'
import {
  indentBefore,
  lineIndent,
  objectAt,
  rootObject,
  sameJson,
  type JsonMember,
  type JsonObjectSpan
} from './json-members'

const SERVERS_KEY = 'mcpServers'

/** Der eigene Eintrag eines Servers, genau so (Kriterium 1 von 08): `${PWD}` ist der Ordner, in dem der Agent läuft. */
export function mcpJsonEntry(server: ProjectServerName): Record<string, unknown> {
  return {
    type: 'http',
    url: `http://${MCP_ENDPOINT_HOST}:\${${MCP_PORT_VARIABLE}:-${MCP_ENDPOINT_DEFAULT_PORT}}${mcpServerPath(server)}`,
    headers: { Authorization: `Bearer \${${MCP_TOKEN_VARIABLE}}`, 'X-Minimap-Folder': '${PWD}' }
  }
}

/** Ein Objekt oben, `mcpServers` darin, wenn da, wieder ein Objekt; alles andere ist dem Format gleich. */
const fileSchema = v.looseObject({ [SERVERS_KEY]: v.optional(v.custom<Record<string, unknown>>(isRecord)) })

interface McpJsonDocument {
  root: JsonObjectSpan
  /** `mcpServers` als Objekt im Text, wenn es da ist. */
  servers: JsonObjectSpan | undefined
}

const OWN_NAMES: readonly string[] = PROJECT_SERVERS.map(projectEntryName)

/** Der Text als Dokument; ungültig auch, wenn `mcpServers` oder ein eigener Name doppelt vorkommt. */
function documentOf(text: string): McpJsonDocument | undefined {
  if (!v.is(fileSchema, parsedJson(text))) return undefined
  const root = rootObject(text)
  if (!root) return undefined
  const named = root.members.filter((member) => member.key === SERVERS_KEY)
  if (named.length > 1) return undefined
  if (!named[0]) return { root, servers: undefined }
  const servers = objectAt(text, named[0].valueStart)
  const own = servers.members.filter((member) => OWN_NAMES.includes(member.key)).map((member) => member.key)
  return new Set(own).size === own.length ? { root, servers } : undefined
}

const valueOf = (text: string, member: JsonMember): unknown =>
  JSON.parse(text.slice(member.valueStart, member.valueEnd)) as unknown

interface Layout {
  newline: string
  /** Eine Stufe der Einrückung, wie die Datei sie hat. */
  unit: string
}

function layoutOf(text: string, root: JsonObjectSpan): Layout {
  const first = root.members[0]
  const indent = first ? indentBefore(text, first.keyStart) : undefined
  const unit = indent?.slice(lineIndent(text, root.open).length)
  return {
    newline: text.includes('\r\n') ? '\r\n' : '\n',
    unit: unit || (/\n\t/.test(text) ? '\t' : '  ')
  }
}

/** Ein Wert als JSON, mehrzeilig in der Einrückung der Datei, eingerückt ab `indent`. */
const render = (value: unknown, indent: string, layout: Layout): string =>
  JSON.stringify(value, null, layout.unit)
    .split('\n')
    .join(layout.newline + indent)

/** Fügt ein Glied am Ende von `span` an, in der Einrückung der vorhandenen Glieder. */
function insertMember(text: string, span: JsonObjectSpan, key: string, value: unknown, layout: Layout): string {
  const closeIndent = lineIndent(text, span.open)
  const head = `${JSON.stringify(key)}: `
  const first = span.members[0]
  const last = span.members.at(-1)
  if (!first || !last) {
    const indent = closeIndent + layout.unit
    const body = `${layout.newline}${indent}${head}${render(value, indent, layout)}${layout.newline}${closeIndent}`
    return text.slice(0, span.open + 1) + body + text.slice(span.close)
  }
  const indent = indentBefore(text, first.keyStart)
  const separator = indent === undefined ? ' ' : layout.newline + indent
  const rendered = render(value, indent ?? lineIndent(text, last.keyStart), layout)
  return `${text.slice(0, last.valueEnd)},${separator}${head}${rendered}${text.slice(last.valueEnd)}`
}

function replaceValue(text: string, member: JsonMember, value: unknown, layout: Layout): string {
  const rendered = render(value, lineIndent(text, member.keyStart), layout)
  return text.slice(0, member.valueStart) + rendered + text.slice(member.valueEnd)
}

/** Nimmt das Glied mit seinem Komma heraus; das letzte lässt ein leeres `{}` zurück. */
function removeMember(text: string, span: JsonObjectSpan, index: number): string {
  const member = span.members[index]!
  const before = span.members[index - 1]
  const after = span.members[index + 1]
  if (before) return text.slice(0, before.valueEnd) + text.slice(member.valueEnd)
  if (after) return text.slice(0, member.keyStart) + text.slice(after.keyStart)
  return text.slice(0, span.open + 1) + text.slice(span.close)
}

function stateOf(text: string, servers: JsonObjectSpan | undefined, server: ProjectServerName): ProjectEntryState {
  const member = servers?.members.find(({ key }) => key === projectEntryName(server))
  if (!member) return 'missing'
  return sameJson(valueOf(text, member), mcpJsonEntry(server)) ? 'configured' : 'modified'
}

const ownEntries = (): Record<string, unknown> =>
  Object.fromEntries(PROJECT_SERVERS.map((server) => [projectEntryName(server), mcpJsonEntry(server)]))

/** Setzt einen Eintrag; `undefined`, wenn der Text ungültig ist. */
function setOne(text: string, server: ProjectServerName): string | undefined {
  const document = documentOf(text)
  if (!document) return undefined
  const layout = layoutOf(text, document.root)
  const name = projectEntryName(server)
  const entry = mcpJsonEntry(server)
  if (!document.servers) return insertMember(text, document.root, SERVERS_KEY, { [name]: entry }, layout)
  const existing = document.servers.members.find(({ key }) => key === name)
  if (!existing) return insertMember(text, document.servers, name, entry, layout)
  return sameJson(valueOf(text, existing), entry) ? text : replaceValue(text, existing, entry, layout)
}

/** Die Teile, in denen sich JSON-Dateien mit `mcpServers` unterscheiden: Name, Ort und Ordner der Datei. */
type JsonServersFile = Pick<ProjectFileFormat, 'file' | 'entry' | 'folder'>

/**
 * Ein Format für eine JSON-Datei mit `mcpServers` und den eigenen Einträgen genau wie in `.mcp.json`; so liest auch
 * Gemini CLI `.gemini/settings.json` (mcp-server/11).
 */
export function jsonServersFormat(place: JsonServersFile): ProjectFileFormat {
  return {
    ...place,
    entries(text) {
      if (text === undefined) return projectEntries(() => 'missing')
      const document = documentOf(text)
      return document && projectEntries((server) => stateOf(text, document.servers, server))
    },
    setUp(text) {
      if (text === undefined) return `${JSON.stringify({ [SERVERS_KEY]: ownEntries() }, null, 2)}\n`
      let current: string | undefined = text
      for (const server of PROJECT_SERVERS) current = current === undefined ? undefined : setOne(current, server)
      return current
    },
    remove(text) {
      let current = text
      for (const server of PROJECT_SERVERS) {
        const document = documentOf(current)
        if (!document) return undefined
        const index = document.servers?.members.findIndex(({ key }) => key === projectEntryName(server)) ?? -1
        if (document.servers && index >= 0) current = removeMember(current, document.servers, index)
      }
      return current
    }
  }
}

export const mcpJsonFormat = jsonServersFormat({ file: '.mcp.json', entry: childEntry(ROOT_ENTRY, '.mcp.json') })
