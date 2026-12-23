/**
 * Der Server `minimap` für die eigenen Sessions (agenten-zugriff/11, Spec „Aufrufer“): Claude nativ bekommt ihn über
 * `--mcp-config`, Codex über die Konfiguration seines App Servers. Beide starten das Programm der App mit
 * `--minimap-mcp-server=minimap` über stdio; der Prozess fragt die lokale Tür (`MINIMAP_AGENT_DOOR`) mit dem Token je
 * Session (`MINIMAP_AGENT_TOKEN`). Kein Token steht in Argumenten oder Konfiguration: Die Einträge nennen nur die
 * Variablen, der Client nimmt die Werte aus seiner Umgebung (wie der Server „studio“, design-studio/24). Rein.
 */
import { AGENT_TOKEN_VARIABLE } from './caller-tokens'
import { AGENT_API_SERVER, AGENT_DOOR_VARIABLE } from './server-identity'
import type { SessionId } from '../brands'

/** Wie der Client den Prozess startet: das Programm der App mit dem Startschalter (`mcpServerArguments`). */
export interface SessionServerCommand {
  readonly command: string
  readonly args: readonly string[]
}

/**
 * Was ein Anbieter für seine Sessions braucht: der Befehl, und ob eine Session in diesem Ordner den Server bekommt
 * (Schalter `mcpServerMinimap` an, Ordner in einer offenen Umgebung, sonst gäbe es kein Token).
 */
export interface SessionAgentApi {
  readonly server: SessionServerCommand
  enabled(cwd: string): boolean
  /**
   * Die Session bekam `minimap`, aber die CLI nennt ihn beim Start nicht: einmal je Session gemeldet, damit das Fehlen
   * im Protokoll steht. Mit `claudeSafeMode` bekommt der Turn ihn gar nicht, dann fehlt er erwartet.
   */
  missing?(): void
}

/**
 * Der Server für einen Prozess, der viele Turns einer Session trägt (der App Server von Codex): mit den Variablen für
 * seine Umgebung (Token je Session, Adresse der Tür) und dem Ende des Tokens, wenn der Prozess endet.
 */
export interface IssuedSessionServer {
  readonly server: SessionServerCommand
  readonly variables: Readonly<Record<string, string>>
  end(): void
}

/** Der Server für eine Session in ihrem Ordner, oder `undefined`, wenn sie keinen bekommt. */
export type SessionServerFor = (session: { cwd: string; sessionId: SessionId }) => IssuedSessionServer | undefined

const SERVER = AGENT_API_SERVER.name
/** Die Variablen, die der Prozess aus der Umgebung der Session braucht. */
const PASSED_VARIABLES = [AGENT_TOKEN_VARIABLE, AGENT_DOOR_VARIABLE] as const

/** Alle Werkzeuge des Servers für die Regeln von Claude Code (`permissions.allow`). */
export const SESSION_SERVER_TOOLS = `mcp__${SERVER}__*`

/** Ist das ein Werkzeug des Servers, so wie Claude Code es nennt (`mcp__minimap__view_show`)? */
export const isSessionServerTool = (name: string): boolean => name.startsWith(`mcp__${SERVER}__`)

/**
 * Der Inhalt für `--mcp-config` von Claude Code: nur dieser Server. Die Werte erweitert Claude Code beim Laden;
 * fehlt eine Variable, bleibt sie leer (`:-`), und das Tor antwortet `no-caller` statt dass der Turn scheitert.
 */
export function claudeSessionServerConfig(server: SessionServerCommand): string {
  const env = Object.fromEntries(PASSED_VARIABLES.map((name) => [name, `\${${name}:-}`]))
  return JSON.stringify({
    mcpServers: { [SERVER]: { type: 'stdio', command: server.command, args: [...server.args], env } }
  })
}

/**
 * Die Schlüssel für `-c` des App Servers von Codex: Befehl, Argumente und die Variablen, die Codex aus seiner
 * Umgebung an den Prozess weitergibt (`env_vars`), nie ihre Werte.
 */
export function codexSessionServerConfig(server: SessionServerCommand): Record<string, unknown> {
  const key = `mcp_servers.${SERVER}`
  return {
    [`${key}.command`]: server.command,
    [`${key}.args`]: [...server.args],
    [`${key}.env_vars`]: [...PASSED_VARIABLES]
  }
}
