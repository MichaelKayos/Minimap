/**
 * Der Server `minimap` der Agenten-API für die eigenen Sessions im Zusammenbau (agenten-zugriff/11): Claude nativ
 * bekommt ihn je Turn in `--mcp-config` (das Token je Session, je Turn neu und an die Session gebunden, gibt
 * `withPrintSessionTokens`), Codex je App Server mit
 * dem Token je Session, das mit dem Prozess endet. Beide nur, solange der Schalter `mcpServerMinimap` an ist und der
 * Ordner in einer offenen Umgebung liegt: Sonst gäbe es kein Token, und der Server antwortete nur `no-caller`.
 */
import type { SessionAgentApi, SessionServerCommand, SessionServerFor } from '../../shared/agent-api/session-server'
import type { SessionVariables } from '../mcp-endpoint'

interface SessionServerParts {
  server: SessionServerCommand
  /** Der Schalter `mcpServerMinimap`. */
  on(): boolean
  /** Liegt der Ordner in einer offenen Umgebung (dann bekommt die Session ein Token)? */
  inEnvironment(cwd: string): boolean
  tokenOfSession: SessionVariables
  /** Claude nennt `minimap` im init nicht, obwohl die Session ihn bekam; einmal je Session. */
  serverMissing?(): void
  /**
   * Die Einstellung `claudeSafeMode`: Claude nativ startet mit `--safe-mode`, der den Server aus `--mcp-config`
   * nimmt; dann bekommt der Turn weder Server noch Token (agenten-zugriff/11). Codex betrifft sie nicht.
   */
  claudeSafeMode?(): boolean
}

export function sessionServers(parts: SessionServerParts): { claude: SessionAgentApi; codex: SessionServerFor } {
  const enabled = (cwd: string) => parts.on() && parts.inEnvironment(cwd)
  return {
    claude: {
      server: parts.server,
      enabled: (cwd) => !parts.claudeSafeMode?.() && enabled(cwd),
      ...(parts.serverMissing && { missing: () => parts.serverMissing?.() })
    },
    codex(session) {
      if (!enabled(session.cwd)) return undefined
      const issued = parts.tokenOfSession(session)
      return issued && { server: parts.server, variables: issued.variables, end: () => issued.end() }
    }
  }
}

/**
 * Das Token je Session nur für Turns, die den Server `minimap` bekommen (`claude.enabled`): Ein vorab erteilter
 * Zugriff soll keinen Lauf decken, der die Agenten-API gar nicht erreicht.
 */
export function tokensWithServer(tokens: SessionVariables, api: Pick<SessionAgentApi, 'enabled'>): SessionVariables {
  return (session) => (api.enabled(session.cwd) ? tokens(session) : undefined)
}

/** Die Server für den Zusammenbau: ohne Befehl (etwa im E2E-Ersatz der Teile) keine. */
export function sessionServersOf(
  server: SessionServerCommand | undefined,
  endpoint: Pick<SessionServerParts, 'inEnvironment' | 'tokenOfSession' | 'serverMissing'>,
  on: () => boolean,
  claudeSafeMode?: () => boolean
) {
  return server && sessionServers({ server, on, ...endpoint, ...(claudeSafeMode && { claudeSafeMode }) })
}
