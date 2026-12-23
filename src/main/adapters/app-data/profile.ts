import { jsonPullRequests } from './pull-request-profile'
import { jsonReviews } from './review-profile'
import { jsonExtensions } from './extension-profile'
import { jsonCosts } from './cost-profile'
import type { Profile } from '../../ports/profile'
import { jsonInbox } from './inbox-profile'
import { jsonStudio } from './studio-profile'
import { jsonResearch } from './research-profile'
import { jsonEditor } from './editor-profile'
import { jsonWorktrees } from './worktree-profile'
import { jsonWorkflows } from './workflow-profile'
import { jsonProviderProfile } from './provider-profile'
import { jsonBoardConfig } from './board-config'
import type { PathPlatform } from '../../../shared/path-containment'
import { jsonInteractions } from './interaction-profile'
import { createAutopilotStore } from './autopilot-store'
import { createRunsStore } from './runs-store'
import { createAutopilotDecisionStore } from './decision-store'
import type { Logger } from '../../ports/logger'
import { jsonWindowProfile } from './window-profile'
import { automationStore } from './automation-store'
import { jsonSessionChoices } from './session-choices'
import { jsonDirectBindings } from './direct-bindings'
import { createStartedFromStore } from './started-from'
import { createAutomaticSessionsStore } from './automatic-sessions'
import type { AppData } from '../../ports/app-data'
import { jsonNativeHistory } from './native-history'
import { jsonRecents } from './recents'
import { jsonSettings } from './settings'
import { jsonCallFiles } from './call-files'

/** Eine Auswahl pro Profil, gemeinsam für alle Fenster. */
export function jsonProfile(data: AppData, log: Pick<Logger, 'error'>, paths: PathPlatform): Profile {
  return {
    pullRequests: jsonPullRequests(data),
    extensions: jsonExtensions(data, log),
    reviews: jsonReviews(data),
    costs: jsonCosts(data, paths),
    interactions: jsonInteractions(data, log, paths),
    inbox: jsonInbox(data),
    studio: jsonStudio(data),
    research: jsonResearch(data),
    editor: jsonEditor(data),
    worktrees: jsonWorktrees(data),
    workflows: jsonWorkflows(data),
    providers: jsonProviderProfile(data),
    boardConfig: jsonBoardConfig(data),
    autopilot: {
      store: createAutopilotStore(data, log, paths),
      runs: createRunsStore(data, log, paths),
      decisions: createAutopilotDecisionStore(data, log, paths)
    },
    windows: jsonWindowProfile(data, log),
    origins: { startedFrom: createStartedFromStore(data), automatic: createAutomaticSessionsStore(data) },
    bindings: jsonDirectBindings(data),
    automations: automationStore(data),
    sessionChoices: jsonSessionChoices(data),
    settings: jsonSettings(data),
    history: jsonNativeHistory(data),
    recents: jsonRecents(data),
    calls: jsonCallFiles(data)
  }
}
