/** Einstieg von src/main/studio: nur, was andere Ordner brauchen (architecture/108). */
export { productModel, activeMarking } from './product-model'
export { createEcsModel } from './ecs-model'
export { readModelEvidence } from './model-evidence'
export { prototypeEntry, readStudio } from './read'
export { createStudioWatch } from './watch'
export { changePrototype, createPrototype, removePrototype } from './write'
export { createStudioSources, type StudioSources } from './sources'
export { changeNote, createNote, removeNote, restoreNote } from './note-write'
export { createNotesWatch } from './notes-watch'
export { createHandoffQueue } from './handoff-queue'
export { createHandoffResults } from './handoff-results'
export { createStudioTool, type StudioTool } from './tool'
export { studioSessionTools } from './session-tools'
export { createCheckApprovals, type CheckApprovals } from './check-approvals'
export { createDevBrowser } from './dev-browser'
export { createDevViews, type DevViews } from './dev-view'
export { createDevFeedback } from './dev-feedback'
export { createDevVersions } from './dev-versions'
export { sourceStamp } from './dev-refresh'
export { createNotesReader } from './notes'
export { ideaDesignSystem } from './idea-design-system'

export { createDesignSystemsWatch } from './design-systems-watch'
export { setDefaultDesignSystem } from './design-systems-default'
export { chosenLinkFor, createDesignSystemWorktrees, defaultLinkFor, type GuidanceOf } from './design-system-links'
export { createTokenBlocks } from './token-blocks'
export {
  createDesignSystemFolder,
  duplicateDesignSystem,
  importDesignSystem,
  linkDesignSystem,
  readProjectDesign,
  type NewDesignSystem
} from './design-systems-create'
export { deleteDesignSystem } from './design-systems-delete'
export { applyFor, chooseDesignSystem, ignoreDesignSystemChange, restoreGuidanceHash } from './design-system-prototype'
export { MAX_DESIGN_BYTES, readDesignText } from './design-system-text'
export { createAssignmentChanges, type AssignmentChanges } from './assignment-changes'
export { createHandoffsPending, type HandoffsPending } from './handoffs-pending'
