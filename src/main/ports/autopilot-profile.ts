import type { AutopilotConfig } from '../../shared/autopilot/config'
import type { HandedPull } from '../../shared/autopilot/handed-pull'
import type { AutopilotMemory } from '../../shared/autopilot/watch'
import type { AutopilotRun } from '../../shared/autopilot/runs'
import type { AutopilotDecisionRuns } from './autopilot-decisions'
import type { AutopilotQuestionRuns } from './autopilot-questions'

type Failure = { reason: 'storage' } | undefined
export interface AutopilotProfile {
  store: {
    config(root: string): AutopilotConfig
    memory(root: string): AutopilotMemory
    saveConfig(root: string, value: AutopilotConfig): Failure
    saveMemory(root: string, value: AutopilotMemory): Failure
    /** Beanspruchte Pull Requests (remote-control/24); `undefined`, wenn sie sich nicht lesen lassen. */
    handed(root: string): HandedPull[] | undefined
    saveHanded(root: string, value: HandedPull[]): Failure
  }
  runs: {
    runs(root: string): AutopilotRun[]
    update(root: string, change: (runs: readonly AutopilotRun[]) => readonly AutopilotRun[]): Failure
  }
  /** Die Entscheidungsläufe (agent-driven-interactions/22, Q47): Inbox-Koordinator schreibt, der Wächter liest. */
  decisions: AutopilotDecisionRuns
  /** Die Rückfragen aus den Tickets (agent-inbox/13): Inbox-Koordinator schreibt, der Wächter liest. */
  questions: AutopilotQuestionRuns
}
