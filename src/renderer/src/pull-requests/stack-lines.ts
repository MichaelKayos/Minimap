/** Was eine Zeile des Stapels in Worten sagt (workflows/90). */
import type { ClaimReason } from '../../../shared/pull-request-claim'
import { pullRequestClaimTexts, type PullRequestClaimTexts } from '../../../shared/i18n/pull-request-claims'
import { githubOf } from '../../../shared/pr-platform'
import type { PullRequest } from '../../../shared/pull-requests'
import type { StackSubject, StackWork } from '../../../shared/workflows/autopilots/stack-view'
import { currentLanguage } from '../composables/use-i18n'
import { formatWhen } from '../util/format'
import { texts } from '../workflows/autopilots/texts'
import type { StackRow } from './stack'

/** „PR 341 · Suche nach Dateinamen“; den Titel nur, wenn die Liste dieses Ordners ihn kennt. */
export function titleOf(
  row: StackSubject,
  items: readonly PullRequest[],
  featureName: (row: StackSubject) => string
): string {
  if (row.pull === undefined) return featureName(row)
  const title = row.own && items.find((item) => githubOf(item)?.number === row.pull)?.title
  return [pullRequestClaimTexts[currentLanguage()].pull(row.pull), title].filter(Boolean).join(' · ')
}

/** Warum sich ein Anspruch nicht freigeben ließ. */
export const claimProblem = (reason: ClaimReason | 'stale', { stale, reasons }: PullRequestClaimTexts): string =>
  reason === 'stale' ? stale : reasons[reason]

/** Seit wann, wie lange her oder worauf: je Zustand das, was ihn erklärt. */
function reasonOf({ state, step, at }: StackWork, until: string | undefined, now: number): string | undefined {
  const t = texts()
  const when = formatWhen(at, now)
  if (state === 'halted') return until
  if (state === 'needs-you') return step
  if (state === 'running') return t.started(when)
  if (state === 'waiting') return undefined
  return t[state](when)
}

/** Der Autopilot, was hinter dem Zustand steht und der Ordner, wenn es nicht der dieses Fensters ist. */
export function stackDetails({ work, own, folder }: StackRow, until: string | undefined, now: number): string[] {
  const name = work && (work.ticket === undefined ? work.autopilot : texts().tickets)
  return [name, work && reasonOf(work, until, now), own ? undefined : folder].filter((one) => typeof one === 'string')
}
