import type { ReviewProfile } from './review-profile'
import type { ExtensionProfile } from './extension-profile'
import type { CostProfile } from './cost-profile'
import type { InboxProfile } from './inbox-profile'
import type { StudioProfile } from './studio-profile'
import type { ResearchProfile } from './research-profile'
import type { EditorProfile } from './editor-profile'
import type { WorktreeProfile } from './worktree-profile'
import type { WorkflowProfile } from './workflow-profile'
import type { ProviderProfile } from './provider-profile'
import type { BoardConfig } from './board-config'
import type { AutopilotProfile } from './autopilot-profile'
import type { WindowProfile } from './window-profile'
import type { AutomationStore } from './automation-store'
import type { SessionChoices } from './session-choices'
import type { SessionBindings, OriginStores } from './session-origins'
import type { Recents } from './recents'
import type { NativeHistory } from './native-history'
import type { SettingsStore } from './settings-store'

import type { PullRequestProfile } from './pull-request-profile'
import type { InteractionProfile } from './interaction-profile'
import type { CallFiles, StoredFile } from './call-files'
import type { ProfileDocument } from './profile-document'

/** Nur für den Zusammenbau. Fachmodule erhalten jeweils ihre eigenen Ausschnitte. */
export interface Profile {
  pullRequests: PullRequestProfile
  extensions: ExtensionProfile
  reviews: ReviewProfile
  costs: CostProfile
  interactions: InteractionProfile
  inbox: InboxProfile
  studio: StudioProfile
  research: ResearchProfile
  editor: EditorProfile
  worktrees: WorktreeProfile
  workflows: WorkflowProfile
  providers: ProviderProfile
  boardConfig: BoardConfig
  autopilot: AutopilotProfile
  windows: WindowProfile
  automations: AutomationStore
  sessionChoices: SessionChoices
  origins: OriginStores
  bindings: SessionBindings
  history: NativeHistory
  settings: SettingsStore
  recents: Recents
  calls: CallFiles
  /** Die Konten der Anbieter (mehrere-konten/02). */
  accounts: StoredFile
  /** Welche Session aus `claude --bg` welche Datei mit dem Server `minimap` hat (agenten-zugriff/27). */
  sessionServerFiles: ProfileDocument
}
