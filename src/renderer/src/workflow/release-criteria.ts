/**
 * Die Freigabekriterien als Zeilen mit Wort, für die Seite eines Releases (releases/10) und „Veröffentlichen …“ (D29),
 * ohne Vue. Den Stand sagt `shared/releases/criteria.ts`.
 */
import { criterionStands, metCount, type CriterionStand } from '../../../shared/releases/criteria'
import type { ReleaseCriterion } from '../../../shared/releases/model'
import { m } from '../composables/use-i18n'
import { referenceOf } from './release-tickets'
import { ticketWord, type ReleaseSource, type TicketWord } from './releases-view'

interface CriterionRow {
  readonly title: string
  /** „alpha #04“; ohne Ticket nichts. */
  readonly reference?: string
  readonly state: TicketWord
  readonly met: boolean
  /** Das Ticket gibt es nicht. */
  readonly missing: boolean
  /** Von Hand abgehakt oder nicht; mit Ticket `undefined`. */
  readonly done?: boolean
}

export interface CriteriaView {
  readonly rows: readonly CriterionRow[]
  readonly met: number
  /** So viele sind nicht erfüllt, auch die mit laufendem oder ohne auffindbares Ticket. */
  readonly open: number
}

function wordOf(stand: CriterionStand, source: ReleaseSource): TicketWord {
  const { counts, releases } = m().workflow
  if (stand.state === 'ticket') return ticketWord(stand.ticket, source)
  if (stand.state === 'met') return { word: releases.criteria.met, icon: 'check' }
  return { word: stand.state === 'open' ? counts.open : releases.common.notFound }
}

/** Die Zeilen in der Reihenfolge der Liste, mit der Summe. */
export function criteriaView(criteria: readonly ReleaseCriterion[], source: ReleaseSource): CriteriaView {
  const stands = criterionStands(criteria, source.tickets)
  const met = metCount(stands)
  const rows = criteria.flatMap((one, at): CriterionRow[] => {
    const stand = stands[at]
    if (!stand) return []
    const row = {
      title: one.title,
      state: wordOf(stand, source),
      met: stand.state === 'met',
      missing: stand.state === 'missing'
    }
    return ['done' in one ? { ...row, done: one.done } : { ...row, reference: referenceOf(one.ticket, source) }]
  })
  return { rows, met, open: criteria.length - met }
}
