/**
 * Die Schalter „Autopilot“ an Feature und Epic (always-on-agents/20) und „Fastlane“ am Feature (workflows/87): eigene
 * Datei, damit `workflow.ts` nicht wächst.
 */
import type { AbsolutePath } from '../../../shared/brands'
import type { FeatureMark } from '../../../shared/workflow/model'
import type { Connection } from '../../ports/connection'
import { setFeatureMark, type BoardWrite, type MarkTarget } from '../../workflow'
import type { WorkflowParts } from './workflow'

export function featureMarkRoutes(
  parts: WorkflowParts,
  environmentPathOf: (page: Connection) => AbsolutePath,
  build: (parts: WorkflowParts, base: AbsolutePath) => Promise<BoardWrite>
) {
  async function mark(sender: Connection, name: FeatureMark, on: boolean, target: MarkTarget) {
    const result = await setFeatureMark(await build(parts, environmentPathOf(sender)), name, on, target)
    parts.board.watch.refreshWorkflow(sender)
    return result
  }
  return {
    setFeatureAutopilot: ({ autopilot, ...target }: { autopilot: boolean } & MarkTarget, sender: Connection) =>
      mark(sender, 'autopilot', autopilot, target),
    setFeatureFastlane: ({ fastlane, features }: { fastlane: boolean; features: string[] }, sender: Connection) =>
      mark(sender, 'fastlane', fastlane, { features })
  }
}
