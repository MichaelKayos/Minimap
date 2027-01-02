/**
 * Die Operationen des Kerns der Agenten-API (agenten-zugriff/14, ADR 0034), nach Anwendungsfällen: Anwendungsfall 1 mit
 * `view.windows` und `view.show` (agenten-zugriff/08) und `view.capture` (agenten-zugriff/09), Anwendungsfall 2 mit
 * `open.*`, `go.back` und `view.highlight` (agenten-zugriff/10), das ECS mit `ecs.*` (studio-ecs/33, 35),
 * „Einen Autopiloten vorschlagen“ mit `autopilots.*` (workflows/78), „Den eigenen Chat benennen“ mit `chat.rename`
 * (remote-control/127), „Aus dem eigenen Chat abzweigen“ mit `chat.branch` (remote-control/211),
 * „Den eigenen Chat wecken lassen“ mit `chat.subscribe`, `chat.subscriptions` und `chat.unsubscribe` (remote-control/138),
 * „Den eigenen Chat wieder vorlegen“ mit `chat.schedule`, `chat.scheduled` und `chat.unschedule` (remote-control/139),
 * „Berichte anlegen dürfen“ mit `chat.request-pages` (remote-control/143),
 * „Den eigenen Chat verknüpfen“ mit `chat.links` (remote-control/238),
 * „Sehen, wie es dem Kern geht“ mit `core.status`
 * (agenten-zugriff/34), „Herausfinden, was Minimap kann“ mit `catalog.*` (agenten-zugriff/39), „Mit dem Board arbeiten“ mit
 * `board.*` (workflow-board/67), „Dem Board folgen“ und „Etwas am Board nachschlagen“ ebenso (workflow-board/71), „Die Prüfung eines Tickets lesen“ (workflow-board/79) und „Zur Prüfung eines Tickets schreiben“ (workflow-board/82) auch, „Ein Ticket ändern“ auch (workflow-board/72), „Ein Feature ändern“ auch (workflow-board/80), „Das Board einrichten“ auch (workflow-board/81), „Die Workflows eines Projekts lesen“ mit `workflows.*` (workflow-board/73), „Die Workflow-Läufe lesen“ (workflow-board/88) und „Entscheiden, was Workflows dürfen“ (workflow-board/89) ebenso, auch „Einen Workflow starten“ (workflow-board/90) und „Einen Workflow-Lauf steuern“ (workflow-board/91), „Anforderungen importieren“ mit `board.*` (workflow-board/84) und „Workflows schreiben“ mit `workflows.*` (workflow-board/85), „Einen Workflow als Skill schreiben“ ebenso (workflow-board/87), „Über Tickets entscheiden“ mit `board.*` (workflow-board/86),
 * „Sehen, wer Zugriff hat“ mit `access.journal` (agenten-zugriff/45),
 * „Entscheiden, wer Zugriff hat“ mit `access.grant`, `access.pre-grant` und `client-tokens.*` (agenten-zugriff/44),
 * „Gekoppelte Geräte verwalten“ mit `devices.*` (agenten-zugriff/59). Den
 * Ereignissen seines Ordners folgt ein Aufrufer mit `events.subscribe` (agenten-zugriff/42), nachschlagen kann er sie mit `events.list` und `events.describe` (agenten-zugriff/79). Den Handler je Operation verlangt das Register im Hauptprozess (`src/main/agent-api/handlers.ts`) beim Übersetzen.
 *
 * „Das Projekt-Kit einrichten“ mit `project-kit.*` (geteilte-domaene/11): Lesen für alle, Schreiben nur der Mensch.
 *
 * Eine Kern-Erweiterung nennt ihre Operationen in `definePlugin`, nicht hier; der ganze Katalog steht in `./catalog.ts`.
 */
import {
  sessionsAnswer,
  sessionsSend,
  sessionsSteer,
  sessionsInterrupt,
  sessionsTimeline
} from './operations/native-turns'
import { NATIVE_PREFLIGHT_OPERATIONS } from './operations/native-preflight'
import { REMOTE_OPERATIONS } from './operations/remote-operations'
import { sessionsStart, sessionsEnd, sessionsRename } from './operations/manage-sessions'
import { sessionsList, sessionsGet, sessionsRead, sessionsWatch } from './operations/read-sessions'
import type { AgentOperation, ReasonOf } from './define-operation'
import {
  boardAdoptIndependentReview,
  boardDecideTicket,
  boardQuickAcceptTicket,
  boardSetFeatureAutopilot,
  boardSetFeatureFastlane,
  boardSetIndependentReview
} from './operations/decide-about-tickets'
import { GRANT_REQUEST_OPERATIONS } from './operations/ask-for-a-grant'
import {
  workflowsActivate,
  workflowsGrant,
  workflowsRevoke,
  workflowsSaveSecret
} from './operations/decide-what-workflows-may-do'
import { accessGrant, accessPreGrant, clientTokensCreate, clientTokensRevoke } from './operations/decide-who-has-access'
import {
  devicesAcceptCertificate,
  devicesActivity,
  devicesRevoke,
  devicesRevokeAll,
  devicesSetRights
} from './operations/manage-paired-devices'
import { feedbackOperations } from './operations/give-feedback'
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
import { catalogDescribe, catalogList } from './operations/find-out-what-minimap-can-do'
import { autopilotEvents, autopilotList, autopilotPropose, autopilotWithdraw } from './operations/propose-an-autopilot'
import { chatRequestPages } from './operations/ask-to-publish-pages'
import { chatBranch } from './operations/branch-your-own-chat'
import { chatLinks } from './operations/link-your-own-chat'
import { chatRename } from './operations/name-your-own-chat'
import { chatSchedule, chatScheduled, chatUnschedule } from './operations/schedule-your-own-chat'
import { chatSubscribe, chatSubscriptions, chatUnsubscribe } from './operations/wake-your-own-chat'
import { eventsSubscribe } from './operations/follow-what-happens'
import { EVENT_CATALOG } from './operations/look-up-events'
import { coreRecording, coreStartRecording, coreStopRecording } from './operations/record-performance'
import { coreStatus } from './operations/see-how-the-core-is'
import { viewCapture, viewShow, viewWindows } from './operations/see-what-the-human-sees'
import { accessJournal } from './operations/see-who-has-access'
import {
  boardOpenImportSource,
  boardPreviewImport,
  boardRunImport,
  boardSurveyImport
} from './operations/import-requirements'
import {
  boardCheckFiles,
  boardCheckRoot,
  boardFeaturePlans,
  boardPlanTemplates,
  boardReviewHistory,
  boardTicketCopy,
  boardTicketImage
} from './operations/look-something-up-on-the-board'
import {
  boardAssignment,
  boardExtraChoices,
  boardIndependentReview,
  boardPointAsset,
  boardPointEvidence,
  boardRecheckFiles,
  boardReturnHistory,
  boardReviewDesign,
  boardReviewNotes,
  boardRunbook
} from './operations/read-the-review'
import { PROJECT_KIT_OPERATIONS } from './operations/set-up-the-project-kit'
import {
  boardAddCriterion,
  boardAddReference,
  boardArchiveTicket,
  boardCheckCriterion,
  boardLinkSession,
  boardPlanCriterion,
  boardRemoveCriterion,
  boardRemoveReference,
  boardReopenTicket,
  boardResolveTicket,
  boardRestoreTicket,
  boardSetStatus,
  boardUnlinkSession
} from './operations/change-a-ticket'
import {
  boardAssignEpic,
  boardCreateFeature,
  boardEditFeature,
  boardLinkEpicSession,
  boardLinkFeatureSession,
  boardReviveFeature,
  boardSunsetFeature,
  boardUnlinkFeatureSession
} from './operations/change-a-feature'
import {
  boardDeleteLocalTemplate,
  boardDeleteTemplate,
  boardSaveConfig,
  boardSaveLocalTemplate,
  boardSaveTemplate,
  boardSeedLocalTemplates,
  boardSeedTemplates,
  boardSetReviewHistory,
  boardStoreConfigInRepo
} from './operations/set-up-the-board'
import { workflowsAskAssistant } from './operations/ask-the-workflow-assistant'
import { boardShowTicketCopy } from './operations/show-a-ticket-of-a-worktree'
import { boardWatch, boardWatchConfig, boardWatchMap, boardWatchTemplates } from './operations/watch-the-board'
import {
  workflowsExportFile,
  workflowsInspect,
  workflowsList,
  workflowsOpen,
  workflowsSkillState,
  workflowsVersion
} from './operations/read-the-workflows'
import {
  workflowsArchive,
  workflowsCopy,
  workflowsCreate,
  workflowsImportDraft,
  workflowsPublish,
  workflowsRemove,
  workflowsRename,
  workflowsRestore,
  workflowsSave
} from './operations/write-the-workflows'
import { workflowsSkillRemove, workflowsSkillRename, workflowsSkillWrite } from './operations/write-workflows-as-skills'
import {
  workflowsEffectPlan,
  workflowsRunBasis,
  workflowsStartableAgents,
  workflowsWatchRuns,
  workflowsWatchStack,
  workflowsWatchTriggers
} from './operations/read-the-workflow-runs'
import { WORKFLOW_RUN_LISTS } from './operations/workflow-run-lists'
import {
  workflowsCatchUp,
  workflowsDeactivate,
  workflowsRepeat,
  workflowsStart,
  workflowsTestService
} from './operations/start-a-workflow'
import {
  workflowsAnswer,
  workflowsCancel,
  workflowsCompensate,
  workflowsFork,
  workflowsIntercept,
  workflowsPause,
  workflowsReconcile,
  workflowsRestart,
  workflowsResume,
  workflowsRetry,
  workflowsStop
} from './operations/steer-a-workflow-run'
import {
  boardAddPointAsset,
  boardAddReviewNote,
  boardBeginAssignment,
  boardBeginReviewNotes,
  boardChooseExtra,
  boardConfirmReviewNotes,
  boardCorrectReviewNotes,
  boardEditReviewNote,
  boardHandOffReviewNotes,
  boardPublishReviewNote,
  boardRemovePointAsset,
  boardRemoveReviewNote,
  boardReopenConfirmedNotes,
  boardReportBug,
  boardSaveRunbook,
  boardUndoQuickAcceptance,
  boardWithdrawObjection,
  boardWritePointText
} from './operations/write-the-review'
import { boardCreateTicket, boardMoveTicket, boardShow } from './operations/work-with-the-board'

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
  autopilotWithdraw,
  chatRename,
  chatBranch,
  chatSubscribe,
  chatSubscriptions,
  chatUnsubscribe,
  chatSchedule,
  chatScheduled,
  chatUnschedule,
  chatRequestPages,
  chatLinks,
  coreStatus,
  coreStartRecording,
  coreStopRecording,
  coreRecording,
  catalogList,
  catalogDescribe,
  boardShow,
  boardCreateTicket,
  boardMoveTicket,
  boardWatch,
  boardWatchConfig,
  boardWatchTemplates,
  boardWatchMap,
  boardCheckRoot,
  boardTicketImage,
  boardPlanTemplates,
  boardCheckFiles,
  boardFeaturePlans,
  boardReviewHistory,
  boardPointEvidence,
  boardPointAsset,
  boardExtraChoices,
  boardReturnHistory,
  boardRecheckFiles,
  boardIndependentReview,
  boardRunbook,
  boardReviewNotes,
  boardReviewDesign,
  boardAssignment,
  boardCheckCriterion,
  boardRemoveCriterion,
  boardPlanCriterion,
  boardAddCriterion,
  boardResolveTicket,
  boardReopenTicket,
  boardArchiveTicket,
  boardRestoreTicket,
  boardAddReference,
  boardRemoveReference,
  boardLinkSession,
  boardUnlinkSession,
  boardSetStatus,
  boardCreateFeature,
  boardEditFeature,
  boardAssignEpic,
  boardSunsetFeature,
  boardReviveFeature,
  boardLinkFeatureSession,
  boardUnlinkFeatureSession,
  boardLinkEpicSession,
  boardSetReviewHistory,
  boardSaveConfig,
  boardStoreConfigInRepo,
  boardSaveTemplate,
  boardDeleteTemplate,
  boardSeedTemplates,
  boardSaveLocalTemplate,
  boardDeleteLocalTemplate,
  boardSeedLocalTemplates,
  boardUndoQuickAcceptance,
  boardReportBug,
  boardWritePointText,
  boardAddPointAsset,
  boardRemovePointAsset,
  boardChooseExtra,
  boardSaveRunbook,
  boardBeginAssignment,
  boardBeginReviewNotes,
  boardCorrectReviewNotes,
  boardAddReviewNote,
  boardEditReviewNote,
  boardPublishReviewNote,
  boardWithdrawObjection,
  boardRemoveReviewNote,
  boardHandOffReviewNotes,
  boardConfirmReviewNotes,
  boardReopenConfirmedNotes,
  boardDecideTicket,
  boardQuickAcceptTicket,
  boardAdoptIndependentReview,
  boardSetFeatureAutopilot,
  boardSetFeatureFastlane,
  boardSetIndependentReview,
  boardOpenImportSource,
  boardSurveyImport,
  boardPreviewImport,
  boardRunImport,
  boardTicketCopy,
  boardShowTicketCopy,
  workflowsList,
  workflowsOpen,
  workflowsVersion,
  workflowsInspect,
  workflowsExportFile,
  workflowsSkillState,
  workflowsWatchRuns,
  workflowsWatchTriggers,
  workflowsWatchStack,
  ...WORKFLOW_RUN_LISTS,
  workflowsStartableAgents,
  workflowsEffectPlan,
  workflowsRunBasis,
  workflowsGrant,
  workflowsRevoke,
  workflowsSaveSecret,
  workflowsActivate,
  ...GRANT_REQUEST_OPERATIONS,
  workflowsStart,
  workflowsRepeat,
  workflowsTestService,
  workflowsDeactivate,
  workflowsCatchUp,
  workflowsPause,
  workflowsResume,
  workflowsStop,
  workflowsCancel,
  workflowsRestart,
  workflowsFork,
  workflowsCompensate,
  workflowsAnswer,
  workflowsRetry,
  workflowsReconcile,
  workflowsIntercept,
  workflowsAskAssistant,
  workflowsCreate,
  workflowsSave,
  workflowsCopy,
  workflowsRename,
  workflowsArchive,
  workflowsRemove,
  workflowsPublish,
  workflowsRestore,
  workflowsImportDraft,
  workflowsSkillWrite,
  workflowsSkillRename,
  workflowsSkillRemove,
  accessJournal,
  accessGrant,
  accessPreGrant,
  clientTokensCreate,
  clientTokensRevoke,
  devicesSetRights,
  devicesRevoke,
  devicesRevokeAll,
  devicesAcceptCertificate,
  devicesActivity,
  ...feedbackOperations,
  eventsSubscribe,
  ...EVENT_CATALOG,
  ...PROJECT_KIT_OPERATIONS,
  sessionsList,
  sessionsGet,
  sessionsRead,
  sessionsWatch,
  sessionsStart,
  sessionsEnd,
  sessionsSend,
  sessionsSteer,
  sessionsInterrupt,
  sessionsTimeline,
  sessionsAnswer,
  ...NATIVE_PREFLIGHT_OPERATIONS,
  sessionsRename,
  ...REMOTE_OPERATIONS
] as const satisfies readonly AgentOperation[]

export type KernelOperations = typeof KERNEL_OPERATIONS

/** Jeder Grund, den eine Operation des Kerns geben kann: ihre eigenen und die allgemeinen. */
export type KernelReason = ReasonOf<KernelOperations[number]>
