/**
 * Minimaps eigene Prozesse im Katalog (cli-aufrufe/06, ADR 0045). Beide startet nicht Minimap, sondern ein Client über
 * stdio; Minimap schreibt nur ihren Aufruf in dessen Konfiguration:
 *
 * - `minimap.mcp-server`: das Programm der App mit dem Startschalter (`shared/mcp/server-switch.ts`), für die Server
 *   „studio“, „extensions“, „interactions“ (`minimap-interactions`), „minimap“ und „work-contexts“; Claude bekommt
 *   ihn über `--mcp-config` oder `mcp_set_servers` auf stdin, Codex über `-c` oder `config` des Threads.
 * - `minimap.inbox`: das Inbox-Programm (`minimap-inbox inbox --environment <pfad>`), im Eintrag für Clients
 *   (`ipc/routes/inbox-access.ts`) und in der MCP-Konfiguration der Inbox-Turns (`claude-provider/turns.ts`).
 *
 * Jeder Eintrag ist Protokoll: Ohne ihn startet der Prozess nicht oder als ganze App. Was je Aufruf wechselt (Art,
 * Profil, Ordner), setzt Minimap (`perCall`); einstellbar ist nichts. Die App nennt kein `--help`. Ohne Import aus
 * `server-switch.ts`, das über die Zusammensetzung diesen Katalog lädt.
 */
import type { CallEntry, CallPath, CallValues } from './types'

export const MCP_SERVER_SWITCH = '--minimap-mcp-server'

/** Protokoll, dessen Wert Minimap je Aufruf setzt; als ein Argument mit „=“, wie die App es liest. */
const perCall = { role: 'protocol', default: 'absent', perCall: true, help: false } as const

const variable = (id: CallEntry['label'], name: string, secret?: true): CallEntry => ({
  id,
  kind: 'env',
  name,
  label: id,
  role: 'protocol',
  default: 'absent',
  ...(secret && { secret })
})

const serverEntries: readonly CallEntry[] = [
  // Beim Entwickeln das Hauptbündel, das Electron laden soll; im Paket fehlt es.
  { id: 'app-entry', kind: 'argument', name: 'app-entry', label: 'app-entry', ...perCall },
  { id: 'mcp-server', kind: 'flag', name: MCP_SERVER_SWITCH, label: 'mcp-server', joined: true, ...perCall },
  { id: 'user-data-dir', kind: 'flag', name: '--user-data-dir', label: 'user-data-dir', joined: true, ...perCall },
  // Nur unter Linux: Chromium startet sonst nicht ohne X-Server oder Wayland.
  { id: 'ozone-platform', kind: 'flag', name: '--ozone-platform', label: 'ozone-platform', joined: true, ...perCall },
  // Nur die Namen: Der Client gibt die Werte aus seiner Umgebung weiter (`shared/agent-api/session-server.ts`).
  variable('agent-token', 'MINIMAP_AGENT_TOKEN', true),
  variable('agent-door', 'MINIMAP_AGENT_DOOR')
]

const inboxEntries: readonly CallEntry[] = [
  {
    id: 'command',
    kind: 'argument',
    name: 'command',
    label: 'command',
    role: 'protocol',
    default: { value: ['inbox'] }
  },
  { id: 'environment-folder', kind: 'flag', name: '--environment', label: 'environment-folder', ...perCall },
  variable('inbox-turn', 'MINIMAP_INBOX_TURN', true)
]

export const MINIMAP_PATHS: readonly CallPath[] = [
  { id: 'minimap.mcp-server', provider: 'minimap', mode: 'pipe', entries: serverEntries },
  { id: 'minimap.inbox', provider: 'minimap', mode: 'pipe', entries: inboxEntries }
]

/** Die Werte für den MCP-Server: Art, Profil, beim Entwickeln das Bündel, unter Linux ohne Anzeige. */
export function mcpServerValues(server: { kind: string; entry?: string; profile: string; system: string }) {
  return {
    ...(server.entry !== undefined && { 'app-entry': { value: server.entry } }),
    'mcp-server': { value: server.kind },
    'user-data-dir': { value: server.profile },
    ...(server.system === 'linux' && { 'ozone-platform': { value: 'headless' } })
  } satisfies CallValues
}

/** Der Ordner der Umgebung für das Inbox-Programm. */
export const inboxServerValues = (environment: string): CallValues => ({
  'environment-folder': { value: environment }
})
