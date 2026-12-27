/**
 * Der Zustand der lokalen Tür (agenten-zugriff/16) für Einstellungen › MCP-Server. Jeden Wechsel meldet der
 * Zusammenbau allen Fenstern (`app/agent-api-wiring.ts`).
 */
import type { AgentDoorState } from '../../../shared/agent-api/door-state'
import { agentDoor as contract } from '../../../shared/contract/agent-door'
import type { Disposable } from '../../ports/disposable'
import type { AppRouter } from '../sender'

/** Was `RouteDependencies` dafür bekommt. */
export interface AgentDoorDependencies {
  /** Die lokale Tür; ohne sie (Tests ohne Tür) gilt sie als noch beim Öffnen. */
  agentDoor?: { state(): AgentDoorState } | undefined
}

export function routeAgentDoor(router: AppRouter, door: AgentDoorDependencies['agentDoor']): Disposable {
  return router.area(contract, {
    state: () => door?.state() ?? { state: 'opening' }
  })
}
