/**
 * Die Risiken eines offenen Releases als Wort mit Zahl und den betroffenen Tickets (releases/08, D18), ohne Vue. Was ein
 * Risiko ist, sagt `shared/releases/risks.ts`; ohne eines entsteht hier nichts.
 */
import type { EntryPath } from '../../../shared/brands'
import type { Release } from '../../../shared/releases/model'
import { blockedTickets, overdueDays, sharedTickets } from '../../../shared/releases/risks'
import { openVersions, ticketEntry } from '../../../shared/releases/scope'
import { blockerLabel, type Blocker } from '../../../shared/workflow/board'
import type { Ticket } from '../../../shared/workflow/model'
import { m } from '../composables/use-i18n'
import { ticketReference, type ReleaseSource } from './releases-view'

interface RiskTicket {
  readonly path: EntryPath
  /** „alpha #04“. */
  readonly reference: string
  readonly title: string
  /** Was es blockiert, oder die Versionen, in denen es steht. */
  readonly detail: string
}

export interface ReleaseRisk {
  readonly key: string
  readonly icon: 'warning' | 'lock' | 'link'
  /** „überfällig seit 3 Tagen“, „2 blockiert“, „1 in 2 Releases“. */
  readonly word: string
  readonly tickets: readonly RiskTicket[]
}

const riskTicket = (ticket: Ticket, source: ReleaseSource, detail: string): RiskTicket => ({
  path: ticket.path,
  reference: ticketReference(ticket, source),
  title: ticket.title,
  detail
})

/** Das überschrittene Zieldatum; `today` als `JJJJ-MM-TT`. */
export function dateRisk(release: Release, today: string): ReleaseRisk | undefined {
  const days = overdueDays(release, today)
  if (!days) return undefined
  return { key: 'date', icon: 'warning', word: m().workflow.releases.risks.overdue(days), tickets: [] }
}

/** „#04“ im selben Feature, sonst wie überall (`ticketReference`). */
const blockerName = (blocker: Blocker, source: ReleaseSource): string =>
  blocker.elsewhere ? ticketReference(blocker, source) : blockerLabel(blocker)

/** Die blockierten Tickets, je mit dem, was sie blockiert. */
function blockedRisk(release: Release, source: ReleaseSource): ReleaseRisk | undefined {
  const blocked = blockedTickets(release, source)
  if (!blocked.length) return undefined
  return {
    key: 'blocked',
    icon: 'lock',
    word: m().workflow.releases.risks.blocked(blocked.length),
    tickets: blocked.map(({ ticket, blockers }) =>
      riskTicket(ticket, source, m().workflow.board.blocked(blockers.map((one) => blockerName(one, source))))
    )
  }
}

/** Alle Risiken der Seite; Tickets in 2 und in 3 Releases stehen getrennt. `all`: alle Releases, auch dieses. */
export function releaseRisks(
  release: Release,
  all: readonly Release[],
  source: ReleaseSource,
  today: string
): ReleaseRisk[] {
  const versionsOf = openVersions(all, source)
  const versions = (ticket: Ticket): string => versionsOf(ticketEntry(ticket)).join(', ')
  const shared = sharedTickets(release, all, source).map(({ releases, tickets }): ReleaseRisk => ({
    key: `shared-${releases}`,
    icon: 'link',
    word: m().workflow.releases.risks.shared(tickets.length, releases),
    tickets: tickets.map((ticket) => riskTicket(ticket, source, versions(ticket)))
  }))
  const date = dateRisk(release, today)
  return [
    // Hier steht das Datum nicht daneben wie auf der Bahn.
    date && { ...date, word: `${m().workflow.releases.fields.planned_release_date} ${date.word}` },
    blockedRisk(release, source),
    ...shared
  ].filter((risk) => risk !== undefined)
}
