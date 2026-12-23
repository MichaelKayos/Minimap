import { APP_FILES, type AppData } from '../../ports/app-data'
import { journal, policies, activations, workspaceSlots, type WorkflowProfile } from '../../ports/workflow-profile'
import { jsonStore } from './atomic-store'

export function jsonWorkflows(data: Pick<AppData, 'readChecked' | 'update'>): WorkflowProfile {
  return {
    runs: jsonStore(data, APP_FILES.workflowRuns, journal),
    policy: jsonStore(data, APP_FILES.workflowPolicy, policies),
    triggers: jsonStore(data, APP_FILES.workflowTriggers, activations),
    workspaces: jsonStore(data, APP_FILES.workflowWorkspaces, workspaceSlots)
  }
}
