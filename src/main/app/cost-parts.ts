/**
 * Kostenbuch (kosten/05) und Preise (kosten/03) für `AppParts.costs`: der Port `UsageTranscripts`
 * (in `host-parts.ts` der echte Leser), die App-Daten und die Worktrees der Umgebung, auch entfernte
 * (ihre Transkripte zählen weiter zur Umgebung). Die Route der Ansicht „Kosten“ (kosten/06) liest beides.
 */
import { createCostBook, createPrices, type CostParts } from '../costs'
import type { Worktrees } from '../git'
import type { AppData } from '../ports/app-data'
import type { Logger } from '../ports/logger'
import { pathPlatformFor } from '../../shared/path-containment'
import type { HostPlatform } from '../ports/host-platform'
import type { UsageTranscripts } from '../ports/usage-transcripts'

/** Was der Zusammenbau dem Kostenbuch gibt. */
export interface CostBookNeeds {
  appData: Pick<AppData, 'readChecked' | 'update'>
  worktrees: Pick<Worktrees, 'rootsOf' | 'removedOf'>
  log: Pick<Logger, 'info' | 'warn'>
}

export function costParts(
  parts: { usageTranscripts: UsageTranscripts; platform: Pick<HostPlatform, 'id'> },
  { appData, worktrees, log }: CostBookNeeds
): CostParts {
  const book = createCostBook({
    appData,
    usage: parts.usageTranscripts,
    worktreesOf: (environment) => [...worktrees.rootsOf(environment), ...worktrees.removedOf(environment)],
    platform: pathPlatformFor(parts.platform.id),
    timeZone: () => Intl.DateTimeFormat().resolvedOptions().timeZone,
    log,
    now: () => new Date()
  })
  return { book, prices: createPrices({ appData, log }), dispose: () => book.dispose() }
}
