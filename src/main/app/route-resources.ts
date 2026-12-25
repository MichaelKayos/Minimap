import { createLayoutStore } from '../windows'
import type { Logger } from '../ports/logger'
import type { Profile } from '../ports/profile'
import type { ProfileRoutes } from '../ipc/profile-routes'

export function profileRoutes(profile: Profile, log: Logger): ProfileRoutes {
  return {
    prProfile: profile.pullRequests,
    layouts: createLayoutStore(profile.windows.layouts, log),
    rightSidebars: profile.windows.sidebar,
    workspaceLibrary: profile.windows.library,
    reviewProfile: profile.reviews,
    extensionProfile: profile.extensions,
    costProfile: profile.costs,
    studioProfile: profile.studio,
    inboxProfile: profile.inbox,
    interactionProfile: profile.interactions,
    autopilotDecisions: profile.autopilot.decisions,
    autopilotQuestions: profile.autopilot.questions,
    research: profile.research,
    workflows: profile.workflows,
    sessionChoices: profile.sessionChoices,
    automations: profile.automations,
    recentItems: profile.recents.items,
    boardConfig: profile.boardConfig,
    editor: profile.editor
  }
}
