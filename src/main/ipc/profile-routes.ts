import type { LayoutStore } from '../windows'
import type { Profile } from '../ports/profile'

export interface ProfileRoutes extends Pick<
  Profile,
  'automations' | 'sessionChoices' | 'boardConfig' | 'workflows' | 'research' | 'editor'
> {
  prProfile: Profile['pullRequests']
  layouts: LayoutStore
  rightSidebars: Profile['windows']['sidebar']
  workspaceLibrary: Profile['windows']['library']
  reviewProfile: Profile['reviews']
  extensionProfile: Profile['extensions']
  costProfile: Profile['costs']
  recentItems: Profile['recents']['items']
  studioProfile: Profile['studio']
  inboxProfile: Profile['inbox']
  interactionProfile: Profile['interactions']
  autopilotDecisions: Profile['autopilot']['decisions']
  autopilotQuestions: Profile['autopilot']['questions']
}
