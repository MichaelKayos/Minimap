/**
 * Das Register der Handler (agenten-zugriff/14): je Operation des Kerns (`KERNEL_OPERATIONS`) genau ein Handler.
 * Fehlt einer, scheitert das Übersetzen (`OperationHandlers`), wie bei `router.area`. Der Handler bekommt den
 * Aufrufer und die geprüfte Eingabe und läuft erst nach dem Zugriff (`./gate.ts`). Die Ports des Kerns kommen als
 * Teile dieser Fabrik herein.
 */
import type { KernelOperations } from '../../shared/agent-api/kernel-operations'
import { autopilotHandlers, type AutopilotHandlerParts } from './autopilots/handlers'
import { ecsDecisionHandlers } from './ecs/decision-handlers'
import { ecsHandlers, type EcsHandlerParts } from './ecs/handlers'
import type { OperationHandlers } from './gate'
import { showHandlers, type ShowHandlerParts } from './show/handlers'
import { viewHandlers, type ViewHandlerParts } from './view/handlers'

/**
 * Was die Handler aus dem Kern brauchen: Anwendungsfall 1 den Stand der Ansicht je Fenster (agenten-zugriff/08),
 * Anwendungsfall 2 dazu den Weg zu einem Fenster, die Dateien und die Namen der Aufrufer (agenten-zugriff/10), das ECS
 * das Produktmodell der Umgebung (studio-ecs/33), die Autopiloten den Dienst der Vorschläge (workflows/78).
 */
export type AgentApiHandlerParts = ViewHandlerParts &
  ShowHandlerParts &
  EcsHandlerParts & { autopilots: AutopilotHandlerParts }

export function agentApiHandlers(parts: AgentApiHandlerParts): OperationHandlers<KernelOperations> {
  return {
    ...viewHandlers(parts),
    ...showHandlers(parts),
    ...ecsHandlers(parts),
    ...ecsDecisionHandlers,
    ...autopilotHandlers(parts.autopilots)
  }
}
