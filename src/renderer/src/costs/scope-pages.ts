/**
 * Die Modelle der Kostenseiten für Epic, Feature, Ticket und „Ohne Ticket“
 * (kosten/07). Jede Seite hat ihre Summe, in der jede Session einmal zählt, und ihre
 * Zeilen im Zeitraum: das Feature je Ticket (mit dem Hinweis auf geteilte Sessions)
 * und die Sessions am Feature selbst, das Ticket und „Ohne Ticket“ je Session, das
 * Epic je Feature und die direkt verknüpften Sessions (kosten/13). Die Session steht
 * in `session-page.ts`.
 */
import type { SessionId } from '../../../shared/brands'
import { m } from '../composables/use-i18n'
import { totalOf, type CostContext, type CostTotal } from './cost-totals'
import { moneyShare } from './money'
import { featureRows, type CostRow, type FeatureRow } from './overview'
import { featureName, epicName } from './scope'
import { amountValue, sessionLines, type SessionLine } from './session-lines'
import { sortRows, type SortColumn, type SortState, type SortValue } from './table-sort'

/** Die Sessions der Seite in allen Tagen, für den letzten aktiven Tag bei leerem Zeitraum. */
interface ScopePage {
  title: string
  total: CostTotal
  sessions: readonly SessionId[]
}

export interface TicketLine extends CostRow {
  /** Der Pfad des Tickets. */
  id: string
  number: string
  type: string
  /** Sessions des Tickets mit Tokens im Zeitraum. */
  sessions: number
  /** Davon an mehr als einem Ticket. */
  sharedSessions: number
}

interface FeaturePage extends ScopePage {
  path: string
  tickets: TicketLine[]
  /** Sessions am Feature selbst, nicht über ein Ticket, und ihre Summe. */
  direct: SessionLine[]
  directTotal: CostTotal
  /** Eine Session zählt bei mehreren Tickets: Die Zeilen ergeben mehr als die Summe. */
  shared: boolean
}

interface TicketPage extends ScopePage {
  number: string
  type: string
  feature?: { id: string; title: string }
  lines: SessionLine[]
}

interface EpicPage extends ScopePage {
  features: FeatureRow[]
  /** Die mit dem Epic verknüpften Sessions (kosten/13) und ihre Summe. */
  direct: SessionLine[]
  directTotal: CostTotal
}

interface SessionListPage extends ScopePage {
  lines: SessionLine[]
}

function ticketLine(context: CostContext, whole: CostTotal, path: string): TicketLine | undefined {
  const { assignment, names } = context.data
  const node = assignment.tickets[path]
  if (!node) return undefined
  const total = totalOf(context, node.sessions)
  if (!total.sum.sessions) return undefined
  const name = names.tickets[path]
  return {
    id: path,
    title: name?.title ?? path,
    number: name?.number ?? '',
    type: node.type,
    total,
    share: moneyShare(total.money, whole.money),
    sessions: total.ids.length,
    sharedSessions: total.ids.filter((id) => (assignment.sessions[id]?.tickets.length ?? 0) > 1).length
  }
}

const byAmount = (a: CostRow, b: CostRow): number =>
  b.total.money.usd - a.total.money.usd || b.total.money.tokens - a.total.money.tokens

export function featurePage(context: CostContext, id: string): FeaturePage | undefined {
  const { assignment, root } = context.data
  const node = assignment.features[id]
  if (!node) return undefined
  const total = totalOf(context, node.sessions)
  const tickets = node.tickets.flatMap((path) => ticketLine(context, total, path) ?? []).sort(byAmount)
  return {
    title: featureName(context.data, id),
    path: `${root}/${id}/`,
    total,
    sessions: node.sessions,
    tickets,
    direct: sessionLines(context, node.direct, total),
    directTotal: totalOf(context, node.direct),
    shared: tickets.some((ticket) => ticket.sharedSessions > 0)
  }
}

export function ticketPage(context: CostContext, path: string): TicketPage | undefined {
  const { assignment, names } = context.data
  const node = assignment.tickets[path]
  if (!node) return undefined
  const total = totalOf(context, node.sessions)
  const page: TicketPage = {
    title: names.tickets[path]?.title ?? path,
    number: names.tickets[path]?.number ?? '',
    type: node.type,
    total,
    sessions: node.sessions,
    lines: sessionLines(context, node.sessions, total)
  }
  if (assignment.features[node.feature])
    page.feature = { id: node.feature, title: featureName(context.data, node.feature) }
  return page
}

export function withoutTicketPage(context: CostContext, title: string): SessionListPage {
  const ids = context.data.assignment.withoutTicket
  const total = totalOf(context, ids)
  return { title, total, sessions: ids, lines: sessionLines(context, ids, total) }
}

export function epicPage(context: CostContext, id: string): EpicPage | undefined {
  const node = context.data.assignment.epics[id]
  if (!node) return undefined
  const total = totalOf(context, node.sessions)
  return {
    title: epicName(context.data, id),
    total,
    sessions: node.sessions,
    features: featureRows(context, total, node.features),
    direct: sessionLines(context, node.direct, total),
    directTotal: totalOf(context, node.direct)
  }
}

export type TicketColumn = 'title' | 'sessions' | 'tokens' | 'amount' | 'share'

const TICKET_VALUES: Record<TicketColumn, (line: TicketLine) => SortValue> = {
  title: (line) => `${line.number} ${line.title}`,
  sessions: (line) => line.sessions,
  tokens: (line) => line.total.money.tokens,
  amount: (line) => amountValue(line.total),
  share: (line) => line.share
}

/** Die Spalten der Tickets eines Features. */
export function ticketColumns(): SortColumn<TicketColumn>[] {
  const words = m().costs.columns
  return [
    { key: 'title', label: words.ticket, sortable: true, firstDirection: 'ascending' },
    { key: 'sessions', label: words.sessions, sortable: true, align: 'end' },
    { key: 'tokens', label: words.tokens, sortable: true, align: 'end' },
    { key: 'amount', label: words.amount, sortable: true, align: 'end' },
    { key: 'share', label: words.shareOfFeature, sortable: true }
  ]
}

export function sortTicketLines(lines: readonly TicketLine[], state: SortState<TicketColumn>): TicketLine[] {
  return sortRows(lines, state, (line, key) => TICKET_VALUES[key](line))
}
