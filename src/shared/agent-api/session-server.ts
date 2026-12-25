/**
 * Der Server `minimap` für die eigenen Sessions (agenten-zugriff/11, 27, Spec „Aufrufer“): Claude nativ bekommt ihn
 * als erste Zeile auf stdin (`mcp_set_servers`), Codex über die Konfiguration seines App Servers. Beide starten das
 * Programm der App mit `--minimap-mcp-server=minimap` über stdio; der Prozess fragt die lokale Tür
 * (`MINIMAP_AGENT_DOOR`) mit dem Token je Session (`MINIMAP_AGENT_TOKEN`). Kein Token steht in Argumenten oder im
 * Eintrag von Claude: Der Prozess erbt die Umgebung des Turns. Rein.
 */
import { AGENT_TOKEN_VARIABLE } from './caller-tokens'
import { AGENT_API_SERVER, AGENT_DOOR_VARIABLE } from './server-identity'
import type { SessionServerCommand } from './session-server-command'
import type { SessionId } from '../brands'

export type { SessionServerCommand } from './session-server-command'

/**
 * Was ein Anbieter für seine Sessions braucht: der Befehl, und ob eine Session in diesem Ordner den Server bekommt
 * (Schalter `mcpServerMinimap` an, Ordner in einer offenen Umgebung, sonst gäbe es kein Token).
 */
export interface SessionAgentApi {
  readonly server: SessionServerCommand
  enabled(cwd: string): boolean
  /** Sind die Interaktionsseiten für diesen Ordner an? Dann erwartet ein Turn ihre Werkzeuge am Server. */
  interactions?(cwd: string): boolean
  /**
   * Die Session bekam `minimap`, aber die CLI nennt ihn beim Start nicht als verbunden: einmal je Session gemeldet,
   * damit das Fehlen im Protokoll steht.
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
  /** Der Client nennt den Server nicht als verbunden; für das Protokoll. */
  missing?(): void
  end(): void
}

/** Der Server für die Sessions von Codex. */
export interface CodexAgentApi {
  /** Der Server für eine Session in ihrem Ordner, oder `undefined`, wenn sie keinen bekommt. */
  issue(session: { cwd: string; sessionId: SessionId }): IssuedSessionServer | undefined
  /**
   * Die Operationen, die eine Session in diesem Ordner jetzt hat; ohne Server keine. Codex merkt eine Änderung nicht
   * selbst, darum vergleicht der Adapter vor jeder Nachricht.
   */
  operations(cwd: string): readonly string[]
}

/** Der Server für Codex im Terminal: Befehl und Tür; das Token hat die Session in ihrer Umgebung. */
export type TerminalServerFor = (cwd: string) => { server: SessionServerCommand; door: string } | undefined

const SERVER = AGENT_API_SERVER.name
/** Alle Werkzeuge des Servers für die Regeln von Claude Code (`permissions.allow`). */
export const SESSION_SERVER_PREFIX = `mcp__${SERVER}__`
export const SESSION_SERVER_TOOLS = SESSION_SERVER_PREFIX + '*'

/**
 * Der Inhalt der Datei für `--mcp-config` einer Terminal-Session (`claude --bg`): nur dieser Server, Token und Tür als
 * Klartext, denn die Umgebung des Starts erreicht die Session nicht (ADR 0047, Nachtrag 9).
 */
export function claudeSessionServerFile(
  server: SessionServerCommand,
  variables: Readonly<Record<string, string>>
): string {
  const entry = { type: 'stdio', command: server.command, args: [...server.args], env: { ...variables } }
  return `${JSON.stringify({ mcpServers: { [SERVER]: entry } }, null, 2)}\n`
}

/** Die Variablen, die der Prozess aus der Umgebung des Turns braucht. */
const PASSED_VARIABLES = [AGENT_TOKEN_VARIABLE, AGENT_DOOR_VARIABLE] as const

/**
 * Der Inhalt für `--mcp-config` eines Gedankens des mitgelieferten Agenten (`TurnInput.agentApi`): nur dieser Server,
 * nie ein Wert. Claude Code erweitert die Namen beim Laden; fehlt eine Variable, bleibt sie leer (`:-`), und das Tor
 * antwortet `no-caller`. Der Agenten-Turn läuft ohne `--safe-mode`, darum genügt ihm die Befehlszeile.
 */
export function claudeSessionServerConfig(server: SessionServerCommand): string {
  const env = Object.fromEntries(PASSED_VARIABLES.map((name) => [name, `\${${name}:-}`]))
  return JSON.stringify({
    mcpServers: { [SERVER]: { type: 'stdio', command: server.command, args: [...server.args], env } }
  })
}

/** Der Anfang der Werkzeugnamen der Interaktionsseiten (`interactions.create` → `interactions_create`). */
const INTERACTIONS_PREFIX = 'interactions_'

/** Ist das ein Werkzeug der Interaktionsseiten, so wie der Server es nennt (ohne `mcp__minimap__`)? */
export const isInteractionsTool = (name: string): boolean => name.startsWith(INTERACTIONS_PREFIX)

/**
 * Die erste Zeile auf stdin eines Turns von Claude Code: die Steueranfrage `mcp_set_servers` mit nur diesem Server. Sie
 * wirkt auch unter `--safe-mode`, das Server aus `--mcp-config` weglässt. Ohne `env`: Der Prozess erbt die Umgebung
 * des Turns samt Token und Tür; `${VAR}` erweiterte Claude Code hier nicht (gemessen, agenten-zugriff/23).
 */
export function claudeServersRequest(server: SessionServerCommand): string {
  const servers = { [SERVER]: { type: 'stdio', command: server.command, args: [...server.args] } }
  const request = { subtype: 'mcp_set_servers', servers }
  return JSON.stringify({ type: 'control_request', request_id: SERVER, request })
}

/**
 * Die Schlüssel für `-c` von Codex im Terminal (ADR 0047, Entscheidung 7): Das Token bleibt in der Umgebung der Session
 * und steht nur als Name in `env_vars`; die Tür ist kein Geheimnis. `cwd` und `enabled` gewinnen gegen einen
 * gleichnamigen Eintrag des Projekts, mit dem Codex Schlüssel für Schlüssel mischt; das Token gilt für die
 * Interaktionsseiten nur aus dem Ordner der Session.
 */
export function codexTerminalServerConfig(
  server: SessionServerCommand,
  door: string,
  cwd: string
): Record<string, unknown> {
  const key = `mcp_servers.${SERVER}`
  return {
    [`${key}.command`]: server.command,
    [`${key}.args`]: [...server.args],
    [`${key}.cwd`]: cwd,
    [`${key}.env_vars`]: [AGENT_TOKEN_VARIABLE],
    [`${key}.env.${AGENT_DOOR_VARIABLE}`]: door,
    [`${key}.enabled`]: true
  }
}
