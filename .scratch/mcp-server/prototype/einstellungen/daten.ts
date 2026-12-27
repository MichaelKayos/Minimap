/**
 * Die erfundenen Daten des Clickdummys mcp-server/02: das Bild der Überwachung in der Form des Vertrags (seit 07 zeigt
 * die echte Gruppe es über den falschen Transport, siehe `endpunkt.ts`) und die Projektdateien `.mcp.json`,
 * `.codex/config.toml` und `.gemini/settings.json` mit ihren Einträgen und Diffs in der Form des Vertrags (seit 08 zeigt
 * die echte Gruppe sie, siehe `projekt.ts`; seit 10 und 11 rechnen die echten Formate Text, Zustände und Diffs). Was die App
 * schreiben würde, steht im Protokoll des Panels.
 */
import type { McpServerName } from '@src/shared/mcp/endpoint'
import type { McpCallEntry, McpClientEntry, McpMonitorSnapshot } from '@src/shared/mcp/monitor'
import { codexTomlFormat } from '@src/main/mcp-endpoint/project/codex-toml'
import type { ProjectFileFormat } from '@src/main/mcp-endpoint/project/format'
import { geminiSettingsFormat } from '@src/main/mcp-endpoint/project/gemini-settings'
import { mcpJsonFormat } from '@src/main/mcp-endpoint/project/mcp-json'
import type {
  ProjectAgentFile,
  ProjectEntries,
  ProjectEntryState,
  ProjectFileStatus
} from '@src/shared/mcp/project-setup'
import { lineDiff } from '@src/shared/util/line-diff'

/** Die Server, die nach außen gehen und einen Projekteintrag haben (Q2, Q13). */
/** Die Server des Clickdummys; `minimap` (agenten-zugriff/14) steht ohne Werkzeuge und Aufrufe daneben. */
export type SharedServer = Exclude<McpServerName, 'minimap'>
export const SHARED_SERVERS: readonly SharedServer[] = ['extensions', 'inbox']

export type EntryState = ProjectEntryState

export interface ProjectFile {
  exists: boolean
  entries: ProjectEntries
}

export const DEFAULT_PORT = 47615
/** In der Form des echten Tokens (`mm_` und 43 Zeichen base64url). */
export const TOKEN = 'mm_7Qf2xK9vR4tLp8WbN3cZ6hJdQe1Ys5Ua0Ig7Ko2Mn4P'

const TOOLS: Record<SharedServer, readonly string[]> = {
  extensions: [
    'scaffold_extension',
    'validate_manifest',
    'build_extension',
    'reload_extension',
    'extension_status',
    'describe_api',
    'list_events'
  ],
  inbox: [
    'register_agent',
    'list_inbox',
    'read_message',
    'send_message',
    'reply',
    'ask_question',
    'answer_question',
    'claim_job',
    'finish_job',
    'attach_artifact',
    'search_inbox',
    'agent_status'
  ]
}

const CLIENTS: readonly (readonly [string, string])[] = [
  ['claude-code', '2.4.1'],
  ['codex-cli', '0.48.0']
]
const LONG_CLIENT = 'claude-code (Terminal im Ordner ~/code/nordlicht/packages/eine-sehr-lange-paketbezeichnung)'

/** Heute 10:42 minus `minutes`. */
const time = (minutes: number): number => new Date().setHours(10, 42 - minutes, 0, 0)

function calls(id: SharedServer, count: number): McpCallEntry[] {
  const tools = TOOLS[id]
  return Array.from({ length: count }, (_, index) => ({
    tool: tools[(index * 3) % tools.length]!,
    at: time(index),
    durationMs: 12 + ((index * 37) % 380),
    outcome: index === 2 ? 'folder-not-open' : index === 9 ? 'tool-failed' : 'ok'
  }))
}

function clients(server: SharedServer, count: number, first: number, long: boolean): McpClientEntry[] {
  return Array.from({ length: count }, (_, index) => {
    const [name, version] = CLIENTS[index % 2]!
    return {
      id: first + index,
      server,
      name: long && index === 0 ? LONG_CLIENT : name,
      version: long && index === 0 ? null : version,
      since: time(40 + index * 3),
      calls: index ? 3 + index : 11
    }
  })
}

/** Das Bild bei laufendem Endpunkt; `load` mit zwölf Clients und 200 Aufrufen je Server. */
export function monitorOf(running: boolean, load: boolean, long: boolean): McpMonitorSnapshot {
  const count = load ? 12 : 2
  const activity = (id: SharedServer, callCount: number) => ({
    mounted: true,
    tools: [...TOOLS[id]],
    callCount: running ? callCount : 0,
    calls: running ? calls(id, Math.min(callCount, 200)) : []
  })
  return {
    clients: running ? [...clients('extensions', count, 1, long), ...clients('inbox', load ? count : 1, 100, false)] : [],
    servers: { extensions: activity('extensions', load ? 4000 : 14), inbox: activity('inbox', load ? 200 : 3),
      minimap: { mounted: true, tools: [], callCount: 0, calls: [] }
    }
  }
}

// Die Projektdateien. Vorhanden mit fremden Einstellungen und einem fremden Server des Teams; die eigenen Einträge
// rechnen die echten Formate des Hauptprozesses (`.mcp.json` 08, `.codex/config.toml` 10, `.gemini/settings.json` 11).

/** Was das Team schon in der Datei hat. */
const TEAM: Record<ProjectAgentFile, string> = {
  '.mcp.json': `${JSON.stringify({ mcpServers: { github: { type: 'http', url: 'https://api.githubcopilot.com/mcp/' } } }, null, 2)}\n`,
  '.codex/config.toml':
    '# Codex im Team\nmodel = "o4-mini"\n\n[mcp_servers.github]\nurl = "https://api.githubcopilot.com/mcp/"\n' +
    'bearer_token_env_var = "GITHUB_TOKEN"\n',
  '.gemini/settings.json': `${JSON.stringify(
    { ui: { theme: 'GitHub' }, mcpServers: { github: { httpUrl: 'https://api.githubcopilot.com/mcp/' } } },
    null,
    2
  )}\n`
}

const FORMATS: readonly ProjectFileFormat[] = [mcpJsonFormat, codexTomlFormat, geminiSettingsFormat]
const context = { port: DEFAULT_PORT }

/** Der von Hand geänderte Eintrag (*abweichend*): ein anderer Port in seiner `url`. */
const withOtherPort = (text: string, server: SharedServer): string =>
  text.replace(
    new RegExp(`(127\\.0\\.0\\.1:)(\\$\\{MINIMAP_MCP_PORT:-${DEFAULT_PORT}\\}|${DEFAULT_PORT})(/mcp/${server})`),
    (_match, host: string, _port: string, path: string) => `${host}48000${path}`
  )

/** Der Text der Datei im Zustand: ohne eigene Einträge der des Teams, sonst eingerichtet und wo nötig geändert. */
function fileText(format: ProjectFileFormat, state: ProjectEntries): string {
  const team = TEAM[format.file]
  if (Object.values(state).every((entry) => entry === 'missing')) return team
  let text = format.setUp(team, context) ?? team
  for (const server of SHARED_SERVERS) if (state[server] === 'modified') text = withOtherPort(text, server)
  return text
}

/** Nach „Einrichten“: alle eigenen eingerichtet. Nach „Entfernen“: keiner mehr. */
export const allAs = (state: EntryState): ProjectEntries => ({ extensions: state, inbox: state })

/** Je Projektdatei ihr Stand im Clickdummy. */
export type ProjectFiles = Record<ProjectAgentFile, ProjectFile>

/** Alle Dateien im selben Stand. */
export const everyFile = (file: ProjectFile): ProjectFiles => ({
  '.mcp.json': file,
  '.codex/config.toml': file,
  '.gemini/settings.json': file
})

/**
 * Die Stände der Projektdateien in der Form des Vertrags (`mcp-project.status`), mit Zuständen und Diffs wie im
 * Hauptprozess (echte Formate, `lineDiff` aus `src/shared`). Fehlt eine Datei, ist jede Zeile neu.
 */
export function projectStatus(files: ProjectFiles): ProjectFileStatus[] {
  return FORMATS.map((format) => {
    const file = files[format.file]
    const before = file.exists ? fileText(format, file.entries) : undefined
    const entries = format.entries(before, context) ?? file.entries
    const states = Object.values(entries)
    const after = format.setUp(before, context) ?? ''
    const removed = before === undefined ? '' : (format.remove(before) ?? before)
    return {
      file: format.file,
      state: 'ready',
      exists: file.exists,
      version: before === undefined ? 'neu' : `v${before.length}`,
      entries,
      setUp: states.every((state) => state === 'configured') ? null : lineDiff(before ?? '', after),
      remove: before !== undefined && states.some((state) => state !== 'missing') ? lineDiff(before, removed) : null
    }
  })
}
