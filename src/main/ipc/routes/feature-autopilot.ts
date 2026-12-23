/** Der Schalter „Autopilot“ an Feature und Epic (always-on-agents/20): eigene Datei, damit `workflow.ts` nicht wächst. */
import type { AbsolutePath } from '../../../shared/brands'
import type { Connection } from '../../ports/connection'
import { setFeatureAutopilot, type AutopilotTarget, type BoardWrite } from '../../workflow'
import type { WorkflowParts } from './workflow'

export function featureAutopilotRoutes(
  parts: WorkflowParts,
  environmentPathOf: (page: Connection) => AbsolutePath,
  build: (parts: WorkflowParts, base: AbsolutePath) => Promise<BoardWrite>
) {
  return {
    setFeatureAutopilot: async (input: { autopilot: boolean } & AutopilotTarget, sender: Connection) => {
      const result = await setFeatureAutopilot(await build(parts, environmentPathOf(sender)), input)
      parts.board.watch.refreshWorkflow(sender)
      return result
    }
  }
}
