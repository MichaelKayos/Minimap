/**
 * Der Merge, den ein Abgleich zuerst sieht, im Datensatz (azure-devops/13): Zustand und Zeit. Nur für Azure DevOps; bei
 * GitHub trägt ihn `sync-prs` nach.
 */
import type { PullRequest } from '../../shared/pull-requests'
import { samePullRequest } from '../../shared/pr-platform'
import { persist, type Catalog } from './files'
import type { PrParts } from './workspace'

/**
 * Trägt nach, was in den Datensätzen fehlt. Geht es nicht, bleibt der Datensatz, wie er ist: Der PR gilt über das Profil
 * trotzdem als gemergt, und der nächste Abgleich versucht es wieder.
 */
export async function recordMerges(files: PrParts['files'], catalog: Catalog, listed: readonly PullRequest[]) {
  const merged = listed.filter((pr) => pr.merged && pr.platform?.kind === 'azure-devops')
  for (const source of catalog.records.values()) {
    const { item, root } = source
    const { platform } = item
    if (item.merged || platform?.kind !== 'azure-devops' || catalog.conflicts.has(item.id)) continue
    const row = merged.find((pr) => pr.platform && samePullRequest(pr.platform, platform))
    if (!row) continue
    // Ohne Worktree des Branches gelten nur gleiche Kopien: Eine allein zu ändern, machte daraus einen Konflikt.
    if (catalog.copied.has(item.id) && item.worktree !== root) continue
    const { platform: at, mergedAt } = row
    await persist(
      files,
      root,
      { ...item, platform: at, merged: true, closed: true, ...(mergedAt && { mergedAt }) },
      source
    )
  }
}
