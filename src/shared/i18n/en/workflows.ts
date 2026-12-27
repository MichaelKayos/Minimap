import { workflowMonitor } from './workflow-monitor'
import { workflowEvidence } from './workflow-evidence'
import { workflowLibrary } from './workflow-library'
import { workflowDecision } from './workflow-decision'
import { workflowCanvas } from './workflow-canvas'

import { workflowService } from './workflow-service'
import { workflowSkill } from './workflow-skill'
import { workflowSkillDialog } from './workflow-skill-dialog'

export const workflows = {
  monitor: workflowMonitor,
  service: workflowService,
  evidence: workflowEvidence,
  library: workflowLibrary,
  canvas: workflowCanvas,
  decision: workflowDecision,
  skill: workflowSkill,
  skillDialog: workflowSkillDialog,
  title: 'Workflows',
  newWorkflow: 'New workflow',
  name: 'Name',
  create: 'Create draft',
  empty: 'No workflows in this project yet.',
  /** Die Liste der Seitenleiste, wenn die Bibliothek nicht lädt: Zustand als Wort (app-rahmen/71). */
  loadFailed: 'Failed to load',
  missing: 'The selected workflow is unavailable in this project.'
}
