/**
 * Die Operationen des Kerns der Agenten-API (agenten-zugriff/14, ADR 0034), nach Anwendungsfällen: Anwendungsfall 1 mit
 * `view.windows` und `view.show` (agenten-zugriff/08) und `view.capture` (agenten-zugriff/09), Anwendungsfall 2 mit
 * `open.*`, `go.back` und `view.highlight` (agenten-zugriff/10), das ECS mit `ecs.*` (studio-ecs/33, 35),
 * „Einen Autopiloten vorschlagen“ mit `autopilots.*` (workflows/78). Den Handler je Operation verlangt das Register im
 * Hauptprozess (`src/main/agent-api/handlers.ts`) beim Übersetzen.
 *
 * Eine Kern-Erweiterung nennt ihre Operationen in `definePlugin`, nicht hier; der ganze Katalog steht in `./catalog.ts`.
 */
import type { AgentOperation, ReasonOf } from './define-operation'
import {
  goBack,
  openFile,
  openSession,
  openTicket,
  openView,
  viewHighlight
} from './operations/show-the-human-something'
import { ecsEditOperation, ecsInspectOperation, ecsListOperation, ecsSimulateOperation } from './operations/ecs'
import { ecsExplainOperation, ecsReplayOperation } from './operations/ecs-decision'
import { autopilotEvents, autopilotList, autopilotPropose, autopilotWithdraw } from './operations/propose-an-autopilot'
import { viewCapture, viewShow, viewWindows } from './operations/see-what-the-human-sees'

/** Die Reihenfolge ist die von `tools/list`. */
export const KERNEL_OPERATIONS = [
  viewWindows,
  viewShow,
  viewCapture,
  openView,
  openFile,
  openSession,
  openTicket,
  goBack,
  viewHighlight,
  ecsListOperation,
  ecsInspectOperation,
  ecsEditOperation,
  ecsSimulateOperation,
  ecsExplainOperation,
  ecsReplayOperation,
  autopilotEvents,
  autopilotList,
  autopilotPropose,
  autopilotWithdraw
] as const satisfies readonly AgentOperation[]

export type KernelOperations = typeof KERNEL_OPERATIONS

/** Jeder Grund, den eine Operation des Kerns geben kann: ihre eigenen und die allgemeinen. */
export type KernelReason = ReasonOf<KernelOperations[number]>
