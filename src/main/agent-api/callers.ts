/**
 * Den Aufrufer erkennen (agenten-zugriff/15, Spec „Aufrufer“): aus dem Token je Session ein `minimap-agent`, aus
 * einem Client-Token ein `external`. Das Token des Rechners hat der Endpunkt schon geprüft; es allein ergibt nie
 * einen Aufrufer. CLI (Ticket 16), stdio-MCP und HTTP-MCP legen dieselben Tokens vor und bekommen so denselben
 * Aufrufer.
 *
 * Vorrang: Liegt ein Token je Session vor, entscheidet es allein; ein ungültiges ergibt keinen Aufrufer, auch wenn
 * daneben ein Client-Token liegt. Ein leerer oder unerweiterter Wert (`${MINIMAP_AGENT_TOKEN}`) zählt wie keiner.
 *
 * Die Umgebung kommt aus dem Token: beim Token je Session aus dem Start der Session, beim Client-Token aus dem
 * Anlegen. `X-Minimap-Folder` ändert sie nicht. Der Grund ist `no-caller`, oder `access-revoked` für ein Token je
 * Session, dessen Session endete oder wechselte (agenten-zugriff/11); kein Token und kein Hash erscheint in dem, was
 * hier herauskommt.
 */
import { AGENT_TOKEN_VARIABLE, CLIENT_TOKEN_VARIABLE, presentedToken } from '../../shared/agent-api/caller-tokens'
import type { AgentId, Caller } from '../../shared/agent-api/caller'
import type { AbsolutePath } from '../../shared/brands'
import { containsPath, type PathPlatform } from '../../shared/path-containment'
import type { McpToolCall } from '../ports/mcp-endpoint'
import type { ClientTokens } from './callers-client-tokens'
import type { SessionTokens } from './callers-session-tokens'
import type { CallerOf, NoCaller } from './gate'

/** Was ein Aufruf vorlegt, roh aus Kopfzeile oder Umgebung. */
export interface PresentedTokens {
  readonly agentToken?: string | undefined
  readonly clientToken?: string | undefined
}

/**
 * Die Tokens aus der Umgebung eines Prozesses: so legen CLI (Ticket 16) und stdio-MCP sie vor, dieselben wie über die
 * Kopfzeilen von HTTP-MCP.
 */
export function tokensFromEnvironment(env: Readonly<Record<string, string | undefined>>): PresentedTokens {
  return { agentToken: env[AGENT_TOKEN_VARIABLE], clientToken: env[CLIENT_TOKEN_VARIABLE] }
}

interface CallerParts {
  sessions: Pick<SessionTokens, 'recognize' | 'ended'>
  clients: Pick<ClientTokens, 'recognize'>
}

const noCaller = { reason: 'no-caller' } as const
const revoked = { reason: 'access-revoked' } as const

/** Der Aufrufer zu den vorgelegten Tokens; `connection` nennt den Weg (`cli`, `mcp:<Sitzung>`), nie ein Geheimnis. */
export function callerOfTokens(parts: CallerParts, presented: PresentedTokens, connection: string): Caller | NoCaller {
  const agentToken = presentedToken(presented.agentToken)
  if (agentToken !== undefined) {
    const session = parts.sessions.recognize(agentToken)
    if (!session) return parts.sessions.ended(agentToken) ? revoked : noCaller
    return {
      kind: 'minimap-agent',
      agentId: session.agentId,
      ...(session.sessionId !== undefined && { sessionId: session.sessionId }),
      environment: session.environment
    }
  }
  const clientToken = presentedToken(presented.clientToken)
  const client = clientToken === undefined ? undefined : parts.clients.recognize(clientToken)
  if (!client) return noCaller
  return { kind: 'external', client: client.clientId, connection, environment: client.environment }
}

/** Der Weg eines Werkzeugaufrufs: die MCP-Sitzung, ohne sie nur `mcp`. */
const connectionOf = (call: McpToolCall): string => (call.client.session ? `mcp:${call.client.session}` : 'mcp')

/** Der Resolver für das Tor (`CallerOf`), aus den Tokens je Session und den Client-Tokens. */
export function createCallerOf(parts: CallerParts): CallerOf {
  return (call) =>
    callerOfTokens(parts, { agentToken: call.agentToken, clientToken: call.clientToken }, connectionOf(call))
}

/** Das Mini-Brain ruft das Tor ohne Session: ein `minimap-agent` mit Kennung, ohne `sessionId`. */
export function minimapAgentCaller(agentId: AgentId, environment: AbsolutePath): Caller {
  return { kind: 'minimap-agent', agentId, environment }
}

/**
 * Die innerste offene Umgebung, die den Ordner eines Starts enthält; synchron, ohne das Dateisystem zu fragen (für
 * `sessionVariables`). Ein Worktree neben der Umgebung zählt nicht; dann bekommt die Session kein Token.
 */
export function innermostEnvironment(open: () => readonly AbsolutePath[], platform: PathPlatform) {
  return (cwd: string): AbsolutePath | undefined =>
    open()
      .filter((environment) => containsPath(environment, cwd, platform))
      .sort((a, b) => b.length - a.length)[0]
}
