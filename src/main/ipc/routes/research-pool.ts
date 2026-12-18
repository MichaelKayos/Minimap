import {
  researchPool,
  type ResearchLink,
  type InsightDraft,
  type ResearchDraft,
  type ResearchResult
} from '../../../shared/contract/research-pool'
import type { AppData } from '../../ports/app-data'
import type { Disposable } from '../../ports/disposable'
import type { Connection } from '../../ports/connection'
import type { WindowRegistry } from '../../ports/window-registry'
import { accessResearchPool } from '../../studio'
import type { AppRouter } from '../sender'

export function routeResearchPool(
  router: AppRouter,
  data: AppData,
  registry: Pick<WindowRegistry, 'environmentOf'>
): Disposable {
  function access(
    sender: Connection,
    expected: string,
    draft?: ResearchDraft | ResearchLink | InsightDraft
  ): ResearchResult {
    const path = registry.environmentOf(sender)?.path
    if (!path || path !== expected) return { reason: 'unavailable' }
    return accessResearchPool(data, path, draft)
  }

  return router.area(researchPool, {
    list: ({ environment }, sender) => access(sender, environment),
    create: ({ environment, ...draft }, sender) => access(sender, environment, draft),
    insight: ({ environment, ...draft }, sender) => access(sender, environment, draft),
    link: ({ environment, ...link }, sender) => access(sender, environment, link)
  })
}
