/**
 * Die ganze Agenten-API im Zusammenbau (agenten-zugriff/08): das Register der Zugriffe (Ticket 17,
 * `access-parts.ts`), die Client-Tokens fremder Clients (Ticket 15), die Erkennung der Aufrufer aus Tokens je Session
 * und Client-Tokens, und das Tor mit dem Server `minimap` (Ticket 14, `agent-api-parts.ts`).
 *
 * Ein widerrufenes Client-Token beendet jeden Zugriff seines Clients (`access.endAllOf`). Endet das Token einer
 * Session (die Session endet oder wechselt), endet kein Zugriff: Das Token gilt nicht mehr (`access-revoked`,
 * agenten-zugriff/11), und alle Sessions teilen bisher denselben Agenten (`SESSION_AGENT_ID`), sein Ende beendete
 * sonst die Zugriffe aller.
 *
 * Hinter dem Tor liegt auch die lokale Tür der CLI (Ticket 16, `agent-door-parts.ts`); sie endet mit der App.
 * `doorVariables` nennt ihre Adresse für die Sessions, die Minimap startet, neben ihrem Token je Session;
 * `agentDoor` ihren Zustand für die Einstellungen, jeden Wechsel bekommen alle Fenster.
 *
 * Heraus gehen die Client-Tokens (für ihre Route, Ticket 15b, und den E2E-Einstieg) und das Tor.
 */
import {
  createCallerOf,
  operationsOfRun,
  createClientTokens,
  holderId,
  holderNameOf,
  ownWindowGlance,
  type AgentApiGate,
  type ClientTokens,
  type SessionTokens
} from '../agent-api'
import type { McpEndpoint } from '../mcp-endpoint'
import type { AgentDoorHost } from '../ports/agent-api-door'
import type { AbsolutePath } from '../../shared/brands'
import type { AutopilotProposals } from '../ports/autopilot-proposals'
import type { AgentDoorState } from '../../shared/agent-api/door-state'
import type { ClientTokenFile } from '../ports/client-tokens'
import type { Logger } from '../ports/logger'
import type { WindowRegistry } from '../ports/window-registry'
import { publish } from '../page/publish'
import { clientTokens as clientTokensContract } from '../../shared/contract/client-tokens'
import { agentDoor as agentDoorContract } from '../../shared/contract/agent-door'
import { pathPlatformFor, sameFolder, type PathPlatform } from '../../shared/path-containment'
import { clientTokenRowsIn } from '../ipc/routes/client-tokens'
import { composeAccess } from './access-parts'
import { composeAgentApi, gateWhileOn, minimapSwitch } from './agent-api-parts'
import { composeAgentDoor } from './agent-door-parts'

type ShowParts = Parameters<typeof composeAgentApi>[0]['show']
type AccessSources = Omit<Parameters<typeof composeAccess>[0], 'nameOf' | 'clientsIn'> & { files: ShowParts['files'] }

interface AgentApiSources {
  endpoint: Pick<McpEndpoint, 'mount'>
  sessionTokens: Pick<SessionTokens, 'recognize' | 'ended'>
  clientTokenFile: ClientTokenFile
  views: Parameters<typeof composeAgentApi>[0]['views']
  capture: Parameters<typeof composeAgentApi>[0]['capture']
  ecsModel: Parameters<typeof composeAgentApi>[0]['ecsModel']
  /** Der Weg einer Aktion des Steuerns zu einem Fenster (`AppWindows.steering`, agenten-zugriff/10). */
  steering: ShowParts['steering']
  log: Pick<Logger, 'error'>
  /**
   * Die lokale Tür (`AppParts.agentDoorHost`) und der Ordner der Nutzerdaten, in dem ihre Datei liegt. Ohne Fenster
   * (Autopilot, `minimap autopilot`) keine: Der Lauf teilt das Profil mit der App und überschriebe sonst ihre Datei.
   */
  door: { host: AgentDoorHost; userData: string } | undefined
}

/**
 * Die Client-Tokens, wie Route und Treiber sie bedienen: Nach Anlegen und Widerruf bekommen die Fenster den neuen
 * Stand (Zeilen „Vorab erteilt“) und `client-tokens.changed`, damit jedes Fenster seine Liste neu liest; ein
 * Widerruf nimmt dazu die vorab erteilten Zugriffe des Clients aus der Einstellung.
 */
function announced(
  clients: ClientTokens,
  access: ReturnType<typeof composeAccess>,
  registry: Pick<WindowRegistry, 'pages' | 'environmentOf'>,
  platform: PathPlatform
): ClientTokens {
  const changed = (): void => {
    access.refresh()
    for (const page of registry.pages()) {
      const environment = registry.environmentOf(page)?.path
      const rows = environment ? clientTokenRowsIn(clients.list(), environment, platform) : []
      publish(page, clientTokensContract.changed, rows)
    }
  }
  return {
    ...clients,
    async create(name, environment) {
      const created = await clients.create(name, environment)
      changed()
      return created
    },
    async revoke(clientId) {
      const revoked = await clients.revoke(clientId)
      access.forgetClient(clientId)
      changed()
      return revoked
    }
  }
}

export function composeAgentApiWiring(
  { operations, ...sources }: AccessSources & Pick<Parameters<typeof composeAgentApi>[0], 'operations'>,
  api: AgentApiSources
): ReturnType<typeof composeAccess> & {
  gate: AgentApiGate
  clientTokens: ClientTokens
  /** Nimmt den Dienst der Vorschläge an; er entsteht erst mit den Routen (workflows/78). */
  connectProposals(service: AutopilotProposals): void
  doorVariables(): Record<string, string>
  /** Die Operationen, die ein eigener Lauf in dieser Umgebung jetzt hat; mit ausgeschaltetem Schalter keine. */
  operationsIn(environment: AbsolutePath): readonly string[]
  agentDoor: { state(): AgentDoorState }
} {
  // `access` steht erst nach dem Register; widerrufen wird ein Token frühestens aus der Oberfläche.
  const clients = createClientTokens({
    file: api.clientTokenFile,
    endAllOf: (holder) => composed.access.endAllOf(holder),
    now: () => Date.now()
  })
  const platform = pathPlatformFor(sources.platform)
  const nameOf = holderNameOf(() => clients.list(), holderId)
  let proposals: AutopilotProposals | undefined
  const composed = composeAccess({
    ...sources,
    nameOf,
    clientsIn: (environment) =>
      clients
        .list()
        .filter((entry) => sameFolder(entry.environment, environment, platform))
        .map(({ clientId }) => clientId)
  })
  void clients.load().then((loaded) => {
    if ('reason' in loaded) api.log.error('agent-api.client-tokens', loaded.reason)
  })
  const callerOf = createCallerOf({ sessions: api.sessionTokens, clients })
  const { gate } = sources.own(
    composeAgentApi({
      endpoint: api.endpoint,
      settings: sources.settings,
      access: composed.access,
      callerOf,
      operations,
      views: api.views,
      capture: api.capture,
      ecsModel: api.ecsModel,
      show: { steering: api.steering, files: sources.files, nameOf },
      autopilots: { proposals: () => proposals, nameOf }
    })
  )
  const doorAt = api.door
  const door =
    doorAt &&
    sources.own(
      composeAgentDoor({
        // Die Tür folgt dem Schalter `mcpServerMinimap` bei jedem Aufruf, wie der Server am Endpunkt.
        gate: gateWhileOn(gate, minimapSwitch(sources.settings)),
        sessions: api.sessionTokens,
        clients,
        userData: doorAt.userData,
        system: sources.platform,
        host: doorAt.host,
        onFailed: (reason) => api.log.error('agent-api.door', reason),
        // Das Wort „Lokale Tür“ in Einstellungen › MCP-Server folgt jedem Wechsel, in jedem Fenster.
        onStateChanged: (state) => {
          for (const page of sources.registry.pages()) publish(page, agentDoorContract.stateChanged, state)
        }
      })
    )
  // Der Blick des eigenen Fensters für den Verweis „Bild“ im Composer (agenten-zugriff/11), ohne Tor.
  const glance = ownWindowGlance({ views: api.views, capture: api.capture })
  return {
    ...composed,
    agentAccess: { ...composed.agentAccess, glance },
    gate,
    connectProposals: (service) => void (proposals = service),
    clientTokens: announced(clients, composed, sources.registry, platform),
    doorVariables: () => door?.variables() ?? {},
    operationsIn: (environment) => operationsOfRun(gate, environment),
    // Ohne Tür gibt es kein Fenster, das nach ihr fragt.
    agentDoor: { state: () => door?.state() ?? { state: 'opening' } }
  }
}
