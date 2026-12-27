/**
 * Kostenbuch (kosten/05) und Preise (kosten/03) für `AppParts.costs`: der Port `UsageTranscripts`
 * (in `host-parts.ts` der echte Leser), die App-Daten und die Worktrees der Umgebung, auch entfernte
 * (ihre Transkripte zählen weiter zur Umgebung). Die Route der Ansicht „Kosten“ (kosten/06) liest beides.
 */
import { createCostBook, createPrices, type CostParts } from '../costs'
import type { GitWorktrees } from '../ports/git'
import type { CostProfile } from '../ports/cost-profile'
import type { Logger } from '../ports/logger'
import { pathPlatformFor } from '../../shared/path-containment'
import type { HostPlatform } from '../ports/host-platform'
import type { UsageFolder, UsageTranscripts } from '../ports/usage-transcripts'

/** Was der Zusammenbau dem Kostenbuch gibt. */
export interface CostBookNeeds {
  costProfile: CostProfile
  worktrees: Pick<GitWorktrees, 'rootsOf' | 'removedOf'>
  log: Pick<Logger, 'info' | 'warn'>
  /** Die Ordner aller Konten von Claude (mehrere-konten/03), bei jedem Lesen neu gefragt. */
  usageFolders?: () => Promise<readonly UsageFolder[]>
}

export function costParts(
  parts: { usageTranscripts: UsageTranscripts; platform: Pick<HostPlatform, 'id'> },
  { costProfile, worktrees, log }: CostBookNeeds
): CostParts {
  const book = createCostBook({
    costProfile,
    usage: parts.usageTranscripts,
    worktreesOf: (environment) => [...worktrees.rootsOf(environment), ...worktrees.removedOf(environment)],
    platform: pathPlatformFor(parts.platform.id),
    timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    log,
    now: () => new Date()
  })
  return { book, prices: createPrices({ costProfile, log }), dispose: () => book.dispose() }
}
