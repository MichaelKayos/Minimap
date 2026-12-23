/**
 * Die Agenten-API im Zusammenbau (agenten-zugriff/14): das Tor aus Katalog, Handlern und dem Register der Zugriffe,
 * und der Server `minimap` unter `/mcp/minimap`, solange sein Schalter `mcpServerMinimap` an ist. Aus hängt ihn aus:
 * Neue Anfragen bekommen `server-disabled`, offene Verbindungen dieses Servers enden (`McpEndpoint.mount`).
 *
 * Das Register (`access`, Ticket 17: `access-parts.ts`) und die Erkennung der Aufrufer (`callerOf`, Ticket 15) kommen
 * als Teile herein. Ohne Erkennung gilt `nobodyCalls`: Jeder Aufruf antwortet `no-caller`, kein Handler läuft.
 */
import { AGENT_OPERATIONS } from '../../shared/agent-api/catalog'
import {
  agentApiHandlers,
  createAgentApiGate,
  minimapMcpServer,
  type AccessRegister,
  type AgentApiGate,
  type AgentApiHandlerParts,
  type CallerOf
} from '../agent-api'
import { mountWhileOn, type McpEndpoint } from '../mcp-endpoint'
import type { Disposable } from '../ports/disposable'
import type { Settings } from '../settings'

/** Erkennt niemanden: bis die Tokens da sind (Ticket 15), bekommt jeder Aufruf `no-caller`. */
export const nobodyCalls: CallerOf = () => ({ reason: 'no-caller' })

interface AgentApiWiring {
  endpoint: Pick<McpEndpoint, 'mount'>
  settings: Pick<Settings, 'get' | 'onSet'>
  access: Pick<AccessRegister, 'check'>
  callerOf: CallerOf
  /** Der Stand der Ansicht je Fenster für Anwendungsfall 1 (`AppWindows.views`, agenten-zugriff/08). */
  views: AgentApiHandlerParts['views']
  /** Die Aufnahme des Fensters für den Blick (`AppParts.windowCapture`, agenten-zugriff/09). */
  capture: AgentApiHandlerParts['capture']
}

/**
 * Das Tor, wie die lokale Tür es fragt (CLI und der Server `minimap` über stdio): Ist der Schalter `mcpServerMinimap`
 * aus, antwortet jeder Aufruf sofort `server-disabled`, auch in Sessions, die schon laufen (agenten-zugriff/14).
 */
export function gateWhileOn(gate: AgentApiGate, on: () => boolean): AgentApiGate {
  return { ...gate, answer: async (call) => (on() ? gate.answer(call) : { reason: 'server-disabled' }) }
}

/** Das Tor für andere Gesichter (lokale Tür der CLI, Mini-Brain) und der eingehängte Server. */
export function composeAgentApi(parts: AgentApiWiring): { gate: AgentApiGate } & Disposable {
  const gate = createAgentApiGate({
    operations: AGENT_OPERATIONS,
    handlers: agentApiHandlers({ views: parts.views, capture: parts.capture }),
    access: parts.access
  })
  const mounted = mountWhileOn({
    endpoint: parts.endpoint,
    settings: parts.settings,
    key: 'mcpServerMinimap',
    name: 'minimap',
    server: minimapMcpServer({ operations: AGENT_OPERATIONS, gate, callerOf: parts.callerOf })
  })
  return { gate, dispose: () => mounted.dispose() }
}
