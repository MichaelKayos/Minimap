import type { ReviewAdoption } from '../../../shared/contract/workflow-review'
import type { AbsolutePath } from '../../../shared/brands'
import type { EvidenceChange } from '../../../shared/workflow/point-evidence'
import type { RunbookStep } from '../../../shared/workflow/runbook'
import type { BugRequest } from '../../../shared/workflow/review-bug'
import type { Connection } from '../../ports/connection'
import {
  adoptReview,
  createPointEvidence,
  runbookFor,
  reportReviewBug,
  workflowConfigOf,
  type BoardWrite
} from '../../workflow'
import type { WorkflowParts } from './workflow'

/** Projektdateien der Prüfung. Die Umgebung kommt ausschließlich vom fragenden Fenster. */
export function reviewAssetRoutes(
  parts: WorkflowParts,
  environmentPathOf: (page: Connection) => AbsolutePath,
  build: (parts: WorkflowParts, base: AbsolutePath) => Promise<BoardWrite>
) {
  const { files, reviewProfile } = parts
  async function book(sender: Connection, path: string) {
    const environment = environmentPathOf(sender)
    const config = await workflowConfigOf(parts, environment)
    return runbookFor(files, parts.board.state, environment, config.root, path)
  }
  async function evidence(sender: Connection) {
    const base = environmentPathOf(sender)
    return createPointEvidence(
      reviewProfile,
      files,
      parts.board.state,
      base,
      (await workflowConfigOf(parts, base)).root
    )
  }
  return {
    adoptReview: async (input: ReviewAdoption, sender: Connection) => {
      const root = environmentPathOf(sender)
      const board = await build(parts, root)
      const result = await adoptReview(board, parts, input, () => parts.registry.environmentOf(sender)?.path === root)
      if (result.kind === 'saved') parts.board.watch.refreshWorkflow(sender)
      return result
    },
    runbook: async (path: string, sender: Connection) => (await book(sender, path)).read(),
    saveRunbook: async (
      { path, version, steps }: { path: string; version: string; steps: RunbookStep[] },
      sender: Connection
    ) => (await book(sender, path)).save(version, steps),
    pointEvidence: async (path: string, sender: Connection) => (await evidence(sender)).read(path),
    pointAsset: async ({ path, id }: { path: string; id: string }, sender: Connection) =>
      (await evidence(sender)).asset(path, id),
    changePointEvidence: async (input: EvidenceChange, sender: Connection) => (await evidence(sender)).change(input),
    reportBug: async (input: BugRequest, sender: Connection) => {
      const result = await reportReviewBug(await build(parts, environmentPathOf(sender)), reviewProfile, input)
      if ('path' in result) parts.board.watch.refreshWorkflow(sender)
      return result
    }
  }
}
