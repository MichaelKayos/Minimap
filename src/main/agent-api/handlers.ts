import { preflightHandlers } from './sessions/preflight'
import { turnHandlers } from './sessions/turns'
import { sessionCommands } from './sessions/commands'
/**
 * Das Register der Handler (agenten-zugriff/14): je Operation des Kerns (`KERNEL_OPERATIONS`) genau ein Handler.
 * Fehlt einer, scheitert das Übersetzen (`OperationHandlers`), wie bei `router.area`. Der Handler bekommt den
 * Aufrufer und die geprüfte Eingabe und läuft erst nach dem Zugriff (`./gate.ts`). Die Ports des Kerns kommen als
 * Teile dieser Fabrik herein.
 */
import { sessionHandlers, type SessionReaders } from './sessions/handlers'
import type { KernelOperations } from '../../shared/agent-api/kernel-operations'
import { boardImportHandlers, type BoardImportHandlerParts } from './board/import-handlers'
import { accessHandlers, type AccessHandlerParts } from './access/handlers'
import { autopilotHandlers, type AutopilotHandlerParts } from './autopilots/handlers'
import { boardChangeHandlers, type BoardChangeHandlerParts } from './board/change-handlers'
import { boardHandlers, type BoardHandlerParts } from './board/handlers'
import { boardDecisionHandlers, type BoardDecisionHandlerParts } from './board/decision-handlers'
import { boardFeatureHandlers, type BoardFeatureHandlerParts } from './board/feature-handlers'
import { boardLookUpHandlers, type BoardLookUpHandlerParts } from './board/look-up-handlers'
import { boardReviewHandlers, type BoardReviewHandlerParts } from './board/review-handlers'
import { boardReviewWriteHandlers, type BoardReviewWriteHandlerParts } from './board/review-write-handlers'
import { boardSettingsHandlers, type BoardSettingsHandlerParts } from './board/settings-handlers'
import { boardWatchHandlers, type BoardWatchHandlerParts } from './board/watch-handlers'
import { ticketCopyHandlers, type TicketCopyHandlerParts } from './board/ticket-copy-handlers'
import { catalogHandlers, type CatalogHandlerParts } from './catalog/handlers'
import { coreHandlers, type CoreHandlerParts } from './core/handlers'
import { pullView } from './device-pulls'
import { withViews } from './device-views'
import { deviceOperations, deviceViews } from './devices/views'
import { deviceSessionOperations, deviceSessionHandlers } from './devices/session-views'
import { deviceWriteOperations, deviceWriteHandlers } from './devices/write-sessions'
import type { probeOperations } from './probe-operations'
import { arrangePullHandler } from './devices/arrange-pull-handler'
import { pullCheckHandler } from './devices/pull-check-handler'
import { pullTicketsHandler, type PullTicketsParts } from './devices/pull-tickets-handler'
import { rankBacklogHandler } from './devices/rank-backlog-handler'
import { accessRequestDeviceHandlers } from './devices/access-request-handlers'
import { checkDeviceHandlers, type CheckHandlerParts } from './devices/check-handlers'
import { answerQuestionHandler } from './devices/answer-question-handler'
import { routineHandler } from './devices/routine-handler'
import { assignAgentHandler } from './devices/assign-agent-handler'
import { markReadHandler } from './devices/mark-read-handler'
import { reportViewHandler } from './devices/report-view-handler'
import { createPhoneViews } from './view/phone-views'
import { projectHandlers } from './devices/project-handlers'
import { remoteTerminalHandlers } from './devices/remote-terminal-handlers'
import { deviceHandlers, type DeviceHandlerParts } from './devices/handlers'
import { ecsDecisionHandlers } from './ecs/decision-handlers'
import { ecsHandlers, type EcsHandlerParts } from './ecs/handlers'
import { fileReadHandlers, type FileReadHandlerParts } from './files/read-handlers'
import { fileWatchHandlers, type FileWatchHandlerParts } from './files/watch-handlers'
import { eventHandlers, type EventHandlerParts } from './events/handlers'
import { feedbackHandlers, type FeedbackHandlerParts } from './feedback/handlers'
import type { OperationHandlers } from './gate'
import { ownChatHandlers, type OwnChatHandlerParts } from './own-chat/handlers'
import { projectKitHandlers, type ProjectKitHandlerParts } from './project-kit/handlers'
import { showHandlers, type ShowHandlerParts } from './show/handlers'
import { viewHandlers, type ViewHandlerParts } from './view/handlers'
import { workflowAssistantHandlers, type WorkflowAssistantHandlerParts } from './workflows/assistant-handlers'
import { workflowReadingHandlers, type WorkflowReadingHandlerParts } from './workflows/reading-handlers'
import { workflowSkillHandlers, type WorkflowSkillHandlerParts } from './workflows/skill-handlers'
import { workflowWritingHandlers, type WorkflowWritingHandlerParts } from './workflows/writing-handlers'
import { grantRequestHandlers } from './workflows/request-handlers'
import { workflowRightsHandlers } from './workflows/rights-handlers'
import type { WorkflowRunHandlerParts } from './workflows/ask-runs'
import { recordingHandlers } from './core/recording-handlers'
import { workflowRunHandlers } from './workflows/run-handlers'
import { workflowStartHandlers } from './workflows/start-handlers'
import { workflowSteerHandlers } from './workflows/steer-handlers'

/**
 * Was die Handler aus dem Kern brauchen: Anwendungsfall 1 den Stand der Ansicht je Fenster (agenten-zugriff/08),
 * Anwendungsfall 2 dazu den Weg zu einem Fenster, die Dateien und die Namen der Aufrufer (agenten-zugriff/10), das ECS
 * das Produktmodell der Umgebung (studio-ecs/33), die Autopiloten den Dienst der Vorschläge (workflows/78), der eigene Chat
 * die nativen Chats (remote-control/127),
 * `core.status` Fassung, Fenster und die Einträge der Zugriffe (agenten-zugriff/34), `catalog.*` die Auskunft des Tors, was ein Aufrufer sieht (agenten-zugriff/39),
 * `board.*` und `workflows.*` die Dienste seiner Umgebung (agenten-zugriff/54), `access.journal` das Journal der Erteilungen (agenten-zugriff/45),
 * `access.grant`, `access.pre-grant` und `client-tokens.*` das Register und die Client-Tokens (agenten-zugriff/44),
 * `devices.*` das Register der gekoppelten Geräte (agenten-zugriff/59),
 * `events.subscribe` den Strom der Ereignisse und ihr Journal (agenten-zugriff/42),
 * `project-kit.*` den Dienst des Projekt-Kits der Umgebung (geteilte-domaene/11).
 */
export type AgentApiHandlerParts = ViewHandlerParts &
  ShowHandlerParts &
  EcsHandlerParts &
  CoreHandlerParts &
  CatalogHandlerParts &
  BoardHandlerParts &
  BoardChangeHandlerParts &
  BoardDecisionHandlerParts &
  BoardFeatureHandlerParts &
  BoardSettingsHandlerParts &
  FileReadHandlerParts &
  FileWatchHandlerParts &
  EventHandlerParts &
  FeedbackHandlerParts &
  ProjectKitHandlerParts &
  BoardWatchHandlerParts &
  BoardLookUpHandlerParts &
  BoardImportHandlerParts &
  BoardReviewHandlerParts &
  BoardReviewWriteHandlerParts &
  TicketCopyHandlerParts &
  WorkflowReadingHandlerParts &
  WorkflowRunHandlerParts &
  CheckHandlerParts &
  PullTicketsParts &
  WorkflowAssistantHandlerParts &
  WorkflowWritingHandlerParts &
  WorkflowSkillHandlerParts &
  AccessHandlerParts &
  DeviceHandlerParts & {
    sessionReaders?: SessionReaders | undefined
    autopilots: AutopilotHandlerParts
    chats: OwnChatHandlerParts
  }

export function agentApiHandlers(parts: AgentApiHandlerParts): OperationHandlers<KernelOperations>
export function agentApiHandlers(parts: { probe: true }): OperationHandlers<typeof probeOperations>
export function agentApiHandlers(parts: AgentApiHandlerParts | { probe: true }) {
  if ('probe' in parts) {
    const views = [...deviceSessionOperations, ...deviceWriteOperations] as const
    return withViews<typeof probeOperations, typeof views>(
      { ...sessionHandlers(), ...turnHandlers(), ...projectHandlers() },
      views,
      { ...deviceSessionHandlers, ...deviceWriteHandlers }
    )
  }
  const phones = createPhoneViews(parts.now ?? (() => new Date()))
  return withViews<KernelOperations, typeof deviceOperations>(
    {
      ...sessionHandlers(parts.sessionReaders),
      ...sessionCommands(parts.sessionReaders),
      ...turnHandlers(parts.sessionReaders),
      ...preflightHandlers(parts.sessionReaders),
      ...viewHandlers({ ...parts, phones }),
      ...showHandlers(parts),
      ...ecsHandlers(parts),
      ...ecsDecisionHandlers,
      ...autopilotHandlers(parts.autopilots),
      ...ownChatHandlers(parts.chats),
      ...coreHandlers(parts),
      ...recordingHandlers(parts),
      ...catalogHandlers(parts),
      ...boardHandlers(parts),
      ...boardChangeHandlers(parts),
      ...boardFeatureHandlers(parts),
      ...boardDecisionHandlers(parts),
      ...boardSettingsHandlers(parts),
      ...boardWatchHandlers(parts),
      ...boardLookUpHandlers(parts),
      ...boardImportHandlers(parts),
      ...boardReviewHandlers(parts),
      ...boardReviewWriteHandlers(parts),
      ...ticketCopyHandlers(parts),
      ...workflowReadingHandlers(parts),
      ...workflowRunHandlers(parts),
      ...workflowRightsHandlers(parts),
      ...grantRequestHandlers({ services: parts.services, nameOf: parts.autopilots.nameOf }),
      ...workflowStartHandlers(parts),
      ...workflowSteerHandlers(parts),
      ...workflowAssistantHandlers(parts),
      ...workflowWritingHandlers(parts),
      ...workflowSkillHandlers(parts),
      ...accessHandlers(parts),
      ...deviceHandlers(parts),
      ...feedbackHandlers(parts),
      ...remoteTerminalHandlers(),
      ...projectHandlers(),
      ...arrangePullHandler(),
      ...pullCheckHandler(parts),
      ...pullTicketsHandler(parts),
      ...rankBacklogHandler(),
      ...reportViewHandler(phones),
      ...markReadHandler(),
      ...answerQuestionHandler(),
      ...routineHandler(),
      ...assignAgentHandler(),
      ...checkDeviceHandlers(parts),
      ...accessRequestDeviceHandlers(parts),
      ...fileReadHandlers(parts),
      ...fileWatchHandlers(parts),
      ...eventHandlers(parts),
      ...projectKitHandlers(parts)
    },
    deviceOperations,
    deviceViews,
    pullView
  )
}
