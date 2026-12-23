/**
 * Der MCP-Endpunkt im Zusammenbau (mcp-server/03): Port und Token-Datei aus den Teilen der App, Port und „Mit der
 * App starten“ aus den Einstellungen, jeder Wechsel des Zustands, ein erneuerter Token (ohne ihn) und, gebündelt, die
 * Überwachung an alle Fenster. Er endet als Schritt beim Beenden
 * und beim Abbau (ADR 0024: kein Dienst über das Beenden hinaus). Den Token liest er gleich beim Zusammenbau, damit
 * das erste Terminal die Variablen schon bekommt.
 *
 * `composeMcpEndpoint` baut dazu den PTY-Port, dessen Terminals die Variablen bekommen (Q9), und startet nach dem
 * Zusammenbau mit der App, wenn „Mit der App starten“ an ist. Jede Session, die in der PTY startet, bekommt dazu ihr
 * Token je Session für die Agenten-API (agenten-zugriff/15); `sessionVariables` gibt dasselbe den Turns ohne Terminal.
 */
import { mcpEndpoint as contract } from '../../shared/contract/mcp-endpoint'
import type { McpEndpointState } from '../../shared/mcp/endpoint'
import type { AppFiles } from '../host'
import { outsideRequests } from '../diagnostics'
import { createSessionTokens, innermostEnvironment, sessionVariables, type SessionTokens } from '../agent-api'
import {
  createMcpEndpoint,
  withEnvironment,
  withSessionTokens,
  type McpEndpoint,
  type SessionVariables
} from '../mcp-endpoint'
import type { AbsolutePath } from '../../shared/brands'
import { pathPlatformFor } from '../../shared/path-containment'
import type { PlatformId } from '../ports/host-platform'
import type { Broadcast } from '../page/publish'
import type { EventSink } from '../ports/event-sink'
import type { Logger } from '../ports/logger'
import type { McpHttpHost, McpTokenFile } from '../ports/mcp-endpoint'
import type { Disposable } from '../ports/disposable'
import type { PtyPort } from '../ports/pty'
import type { Settings } from '../settings'
import type { Shutdown } from './lifecycle'

/** Was `AppParts.mcpEndpoint` liefert: der HTTP-Host und die Token-Datei unter den Nutzerdaten. */
export interface McpEndpointHostParts {
  http: McpHttpHost
  tokenFile: McpTokenFile
}

interface McpEndpointSources {
  host: McpEndpointHostParts
  log: Pick<Logger, 'info' | 'error'>
  /** Erst beim ersten Start gefragt; die Einstellungen entstehen im Zusammenbau später. */
  settings: () => Pick<Settings, 'get'>
  broadcast: Broadcast
  /** Der Sink, erst beim Erneuern gefragt: Er entsteht im Zusammenbau später (`mcp-endpoint.token-renewed`). */
  events: () => Pick<EventSink, 'publish'>
  own: (resource: Shutdown) => unknown
}

const bound = ({ state }: McpEndpointState): boolean => state === 'starting' || state === 'running'

export function createAppMcpEndpoint({ host, log, settings, broadcast, events, own }: McpEndpointSources): McpEndpoint {
  const endpoint = createMcpEndpoint({
    ...host,
    log,
    port: () => settings().get('mcpEndpointPort'),
    autoStart: () => settings().get('mcpEndpointAutoStart')
  })
  const unfollow = endpoint.onChange((state) => broadcast(contract.stateChanged, state))
  const unwatch = endpoint.onMonitorChange(() => broadcast(contract.monitorChanged, endpoint.monitor()))
  // Nie mit dem Token selbst: Das Fenster liest ihn mit `mcp-endpoint.token` (architecture/135).
  const unrenew = endpoint.onTokenChange(() => events().publish('mcp-endpoint.token-renewed', {}))
  own({
    name: 'mcp-endpoint.stop',
    // Nur ein gebundener Endpunkt hält das Beenden an; sonst endet die App sofort (`quit-flow.ts`).
    shutdown: () => (bound(endpoint.state()) ? endpoint.shutdown() : undefined),
    dispose: () => {
      unfollow()
      unwatch()
      unrenew()
      void endpoint.shutdown()
    }
  })
  void endpoint.prepare()
  return endpoint
}

/** Der Ort der Token-Datei: unter den Nutzerdaten, nie im Ordner einer Umgebung (Q9). */
export const mcpTokenPath = (appFiles: Pick<AppFiles, 'file'>) => appFiles.file('mcp-endpoint', 'token')

/** Was `composeMcpEndpoint` aus `AppParts` nimmt. */
interface EndpointAppParts {
  pty(log: Logger, appFiles: AppFiles): PtyPort
  mcpEndpoint(appFiles: AppFiles): McpEndpointHostParts
}

/**
 * Endpunkt und PTY-Port für `compose.ts`. `later` fragt Einstellungen und Fenster erst, wenn sie gebraucht werden: Sie
 * entstehen im Zusammenbau weiter unten. Der Start mit der App kommt nach dem Zusammenbau; ein Fenster, das früher nach
 * dem Hinweis fragt, wartet auf ihn (`takeStartupHint`). Der Port ist nach dem Endpunkt angemeldet und endet so vor ihm.
 */
export function composeMcpEndpoint(
  parts: EndpointAppParts & { platform: { id: PlatformId } },
  {
    appFiles,
    log,
    own,
    headless
  }: { headless?: boolean; appFiles: AppFiles; log: Logger; own: (resource: Shutdown | Disposable) => unknown },
  later: () => {
    settings: Pick<Settings, 'get'>
    broadcast: Broadcast
    events: Pick<EventSink, 'publish'>
    openEnvironments(): readonly AbsolutePath[]
    /** Die Adresse der lokalen Tür (`MINIMAP_AGENT_DOOR`, agenten-zugriff/16), neben dem Token je Session. */
    doorVariables(): Readonly<Record<string, string>>
  }
): {
  mcpEndpoint: McpEndpoint
  pty: PtyPort
  sessionTokens: SessionTokens
  tokenOfSession: SessionVariables
  /** Bekäme eine Session in diesem Ordner ein Token (er liegt in einer offenen Umgebung)? */
  inEnvironment(cwd: string): boolean
} {
  const mcpEndpoint = createAppMcpEndpoint({
    host: parts.mcpEndpoint(appFiles),
    log,
    settings: () => later().settings,
    broadcast: (entry, value) => later().broadcast(entry, value),
    events: () => later().events,
    own
  })
  // Eine PTY mit Zeitgebern und Socket gehört zu keiner Anfrage, auch wenn sie in einer startet (architecture/120).
  const pty = outsideRequests(parts.pty(log, appFiles), ['spawn', 'warmUp', 'reconnect'])
  own({ dispose: () => pty.shutdown() })
  if (!headless) queueMicrotask(() => void mcpEndpoint.startWithApp())
  // Die Tokens je Session gelten nur im Speicher und enden mit der App (agenten-zugriff/15).
  const sessionTokens = createSessionTokens()
  own({ dispose: () => sessionTokens.dispose() })
  const environmentOf = innermostEnvironment(() => later().openEnvironments(), pathPlatformFor(parts.platform.id))
  const tokens = sessionVariables(sessionTokens, environmentOf)
  const tokenOfSession: SessionVariables = (session) => {
    const issued = tokens(session)
    return issued && { ...issued, variables: { ...later().doorVariables(), ...issued.variables } }
  }
  const withVariables = withEnvironment(pty, mcpEndpoint.environment)
  return {
    mcpEndpoint,
    pty: withSessionTokens(withVariables, tokenOfSession),
    sessionTokens,
    tokenOfSession,
    inEnvironment: (cwd) => environmentOf(cwd) !== undefined
  }
}
