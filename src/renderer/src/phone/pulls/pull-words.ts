/** Zustände und Zeiten eines Pull Requests als Wörter. */
import type { PrCheckState, PrView } from '../../../../shared/pull-request-view'
import { prReference } from '../../../../shared/pr-platform'
import type { RemotePull } from '../../../../shared/remote/pulls'
import type { RemoteText } from '../../../../shared/i18n/remote'
import type { PullRequestsMessages } from '../../../../shared/i18n/de/pull-requests'
import { m } from '../../composables/use-i18n'
import type { PullTab } from '../route'

type Ci = NonNullable<RemotePull['ci']>

/** Der Stand aus frisch gelesenen Prüfungen; übersprungene und abgebrochene zählen nicht als bestanden. */
export function ciOf(checks: PrView['checks']): Ci | undefined {
  const has = (state: PrCheckState): boolean => !!checks?.some((check) => check.state === state)
  if (has('failed')) return 'failed'
  if (has('running')) return 'pending'
  return has('passed') && !has('cancelled') && !has('unknown') ? 'passed' : undefined
}

/** Was schiefging, zuerst; dann, was noch läuft. Darin bleibt die Reihenfolge der Plattform. */
const checkOrder: readonly PrCheckState[] = ['failed', 'running', 'cancelled', 'unknown', 'passed', 'skipped']
export const inUrgency = (checks: NonNullable<PrView['checks']>): NonNullable<PrView['checks']> =>
  checks.toSorted((a, b) => checkOrder.indexOf(a.state) - checkOrder.indexOf(b.state))

/** Die Namen der fehlgeschlagenen Prüfungen. */
export const failedNames = (checks: PrView['checks']): string[] =>
  (checks ?? []).filter(({ state }) => state === 'failed').map(({ name }) => name)

/** Die Nummer, wie die Plattform sie schreibt; fehlt, solange der PR nur auf dem Rechner liegt. */
export const pullNumber = ({ number, platform = 'github' }: Pick<RemotePull, 'number' | 'platform'>) =>
  number === undefined ? undefined : prReference({ kind: platform, number })

interface StateWord {
  text: string
  bad?: true
}

/** Stufe, Entwurf, CI und Blocker. Was der Rechner nicht weiß, fehlt. */
export function stateWords(
  pull: Pick<RemotePull, 'stage' | 'draft' | 'number' | 'ci' | 'blocked' | 'blockers'>,
  words: PullRequestsMessages,
  { ci, blocked, blockedBy }: RemoteText['pulls']
): StateWord[] {
  return [
    ...(pull.stage ? [{ text: words.stages[pull.stage] }] : []),
    { text: pull.number === undefined ? words.unpublished : pull.draft ? words.draft : words.open },
    ...(pull.ci ? [{ text: ci[pull.ci], ...(pull.ci === 'failed' && { bad: true as const }) }] : []),
    ...(pull.blocked ? [{ text: pull.blockers.length ? blockedBy(pull.blockers.join(', ')) : blocked }] : [])
  ]
}

/** Wie ein Reiter des Pull Requests heißt. */
export const pullTabWord = (tab: PullTab, words: PullRequestsMessages): string =>
  tab === 'checks' ? words.checks : words.tabs[tab]

/** `45 s`, `2 min 30 s`, `1 h 4 min`: genauer als `formatDuration` der Kosten, das ab einer Minute die Sekunden weglässt. */
export function durationWord(ms: number): string {
  const units = m().costs.duration
  const seconds = Math.round(ms / 1000)
  const minutes = Math.floor(seconds / 60)
  if (minutes >= 60) return units.hours(Math.floor(minutes / 60), minutes % 60)
  if (!minutes) return units.seconds(seconds)
  return seconds % 60 ? `${units.minutes(minutes)} ${units.seconds(seconds % 60)}` : units.minutes(minutes)
}
