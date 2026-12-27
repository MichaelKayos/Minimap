/**
 * Der Server `minimap` der Agenten-API für die eigenen Sessions im Zusammenbau (agenten-zugriff/11, 27): Claude nativ
 * bekommt ihn je Turn über stdin (das Token je Session, je Turn neu und an die Session gebunden, gibt
 * `withPrintSessionTokens`), Codex je App Server mit dem Token je Session, das mit dem Prozess endet, Codex im Terminal
 * über den Startbefehl und `claude --bg` über eine Datei je Session (`createSessionServerFiles`). Alle nur, solange der
 * Schalter `mcpServerMinimap` an ist und der Ordner in einer Umgebung liegt: Sonst gäbe es kein Token, und der Server
 * antwortete nur `no-caller`.
 */
import type {
  CodexAgentApi,
  SessionAgentApi,
  SessionServerCommand,
  TerminalServerFor
} from '../../shared/agent-api/session-server'
import { createSessionServerFiles } from '../agent-api'
import type { SessionVariables } from '../mcp-endpoint'
import type { AppFiles } from '../host'
import type { Logger } from '../ports/logger'
import type { ProfileDocument } from '../ports/profile-document'
import type { SessionServerFiles } from '../ports/session-server-files'
import type { Disposable } from '../ports/disposable'
import type { LocalEvents } from '../page/local-events'
import type { Sessions } from '../sessions'
import type { ToolConfigFiles } from '../ports/studio-tool'

interface SessionServerParts {
  server: SessionServerCommand
  /** Der Schalter `mcpServerMinimap`. */
  on(): boolean
  /** Liegt der Ordner in einer Umgebung (dann bekommt die Session ein Token)? */
  inEnvironment(cwd: string): boolean
  tokenOfSession: SessionVariables
  /** Die Operationen, die ein eigener Lauf in diesem Ordner jetzt hat (`operationsOfRun`). */
  operationsIn(cwd: string): readonly string[]
  /** Die Adresse der lokalen Tür; ohne sie erreicht kein Server die App. */
  door(): string | undefined
  /** Der Client nennt `minimap` nicht als verbunden, obwohl die Session ihn bekam. */
  serverMissing?(): void
}

interface SessionServers {
  claude: SessionAgentApi
  codex: CodexAgentApi
  terminal: TerminalServerFor
}

export function sessionServers(parts: SessionServerParts): SessionServers {
  const { server } = parts
  const enabled = (cwd: string) => parts.on() && parts.inEnvironment(cwd)
  const operations = (cwd: string) => (enabled(cwd) ? parts.operationsIn(cwd) : [])
  const missing = parts.serverMissing && { missing: () => parts.serverMissing?.() }
  return {
    claude: {
      server,
      enabled,
      interactions: (cwd) => operations(cwd).some((id) => id.startsWith('interactions.')),
      ...missing
    },
    codex: {
      issue(session) {
        if (!enabled(session.cwd)) return undefined
        const issued = parts.tokenOfSession({ ...session, provider: 'codex' })
        return issued && { server, variables: issued.variables, ...missing, end: () => issued.end() }
      },
      operations
    },
    terminal(cwd) {
      const door = parts.door()
      return door !== undefined && enabled(cwd) ? { server, door } : undefined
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

/** Was der Zusammenbau dazu von Endpunkt und Tor weiß. */
export type SessionServerEndpoint = Omit<SessionServerParts, 'server' | 'on'>

/** Die Server für den Zusammenbau: ohne Endpunkt oder Befehl (etwa im E2E-Ersatz der Teile) keine. */
export function sessionServersOf(
  server: SessionServerCommand | undefined,
  endpoint: SessionServerEndpoint | undefined,
  on: () => boolean
): Partial<ReturnType<typeof sessionServers>> {
  return server && endpoint ? sessionServers({ server, on, ...endpoint }) : {}
}

/** Was der Zusammenbau für die eigenen Sessions zusammensteckt. */
interface SessionServerWiring {
  parts: {
    agentApiServer?(files: AppFiles): SessionServerCommand
    sessionServerFiles?(files: AppFiles): ToolConfigFiles
  }
  appFiles: AppFiles
  endpoint: Omit<SessionServerEndpoint, 'serverMissing'>
  profile: { sessionServerFiles: ProfileDocument }
  log: Pick<Logger, 'error' | 'warn'>
  /** Erst gefragt, wenn eine Session geendet haben soll; die Sessions entstehen im Zusammenbau später. */
  sessions(): Pick<Sessions, 'listedNow' | 'listedAfresh'>
}

/**
 * Die Dateien der Sessions aus `claude --bg` und dem Autopiloten (ohne Ordner oder Befehl, im Ersatz der Teile in
 * Tests, keine) und der Endpunkt für Turns und Threads: Nennt ihr Client `minimap` nicht, steht das im Protokoll.
 */
export function sessionServerWiring(
  { parts, appFiles, endpoint, profile, log, sessions }: SessionServerWiring,
  on: () => boolean
): { sessionServerFiles: SessionServerFiles | undefined; endpoint: SessionServerEndpoint } {
  const files = parts.sessionServerFiles?.(appFiles)
  const server = parts.agentApiServer?.(appFiles)
  const stored = profile.sessionServerFiles
  return {
    sessionServerFiles:
      files &&
      server &&
      createSessionServerFiles({
        ...{ server, on, files, stored, log },
        tokenOf: endpoint.tokenOfSession,
        // Gelistet ist auch eine ruhende Session; antwortet ihr Konto nicht, wirft die Abfrage.
        running: async (id, shared) => !!(await sessions()[shared ? 'listedNow' : 'listedAfresh'](id))
      }),
    endpoint: {
      ...endpoint,
      serverMissing: () => log.warn('agent-api.session-server', { reason: 'agent-api-server-missing' })
    }
  }
}

/** Das gemeldete Ende einer Session beendet ihr Token (`SessionServerFiles.end`); Chats haben ihre eigenen Tokens. */
export function endWithSessions(
  files: Pick<SessionServerFiles, 'end'> | undefined,
  events: Pick<LocalEvents, 'on'>
): Disposable {
  const unlisten = events.on('session.ended', ({ payload }) => {
    if (payload.kind === 'cli') void files?.end(payload.sessionId)
  })
  return { dispose: unlisten }
}
