/**
 * Der App-Rahmen der Interaktionsseiten im Hauptprozess (agent-driven-interactions/04):
 * Gast je Frage, lokale Auswahl und Antworten über den Controller.
 */
export { createInteractionFrame, type InteractionFrame } from './frame'
export { VIEW_WRITE_MS } from './view-writes'
export { createFileGrants, type FileGrants } from './file-grants'
export { createNetworkGrants, type NetworkGrants } from './network-grants'
export { createGuestCopies } from './guest-copies'
export { GUEST_IDLE_MS, MAX_LIVE_GUESTS } from './activity'
export { createLiveGrants, type LiveGrants } from './live-grants'
export { createManualLinks, type ManualLinks } from './manual-links'
export { createInteractionPins, type InteractionPins } from './pins'
export { createDocumentAdoption, type DocumentAdoption } from './document-adoption'
export { createVersionHistory, type VersionHistory } from './version-history'
export { createInteractionHandover, type InteractionHandover } from './handover'
export { createStudioExchange, type StudioExchange } from './studio-exchange'
export { createStyleRules, type StyleRules } from './style-rules'
export { createReportFollowUp, type ReportFollowUp } from './report-followup'
export { createArchitectureOrder, type ArchitectureOrder } from './architecture-order'
export { createWorkflowDecisions } from './workflow-decisions'
export { createInteractionExport, type InteractionExport } from './export'
