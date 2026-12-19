/**
 * Sessions als Zeilen einer Kostentabelle (kosten/07): auf der Ticketseite, unter
 * „Ohne Ticket“, am Feature, am Epic und als gestartete Sessions unter einer Session.
 * Je Zeile Status, Beginn, Laufzeit, Summe im Zeitraum, Anteil am Ganzen und die
 * Hinweise „geteilt mit n Tickets“, „gestartet aus …“, „n Subagenten“, „Transkript
 * gelöscht“, „Betrag gemeldet“ und „außerhalb der App gestartet“, wenn sie zutreffen.
 */
import type { SessionId } from '../../../shared/brands'
import type { Runtime } from '../../../shared/claude-data/usage-session'
import type { CostSessionFacts } from '../../../shared/costs/cost-data'
import type { SessionStatus } from '../../../shared/session'
import { m } from '../composables/use-i18n'
import { totalOf, type CostContext, type CostTotal } from './cost-totals'
import { moneyShare } from './money'
import type { CostRow } from './overview'
import { sessionName } from './scope'
import { sortRows, type SortColumn, type SortState, type SortValue } from './table-sort'

type SessionNoteKey =
  | 'shared'
  | 'startedFrom'
  | 'subagents'
  | 'transcriptGone'
  | 'reported'
  | 'includesOrigin'
  | 'outside'

export interface SessionNote {
  key: SessionNoteKey
  text: string
}

export interface SessionLine extends CostRow {
  id: SessionId
  status?: SessionStatus
  startedAt?: string
  runtime?: Runtime
  notes: SessionNote[]
  /** Außerhalb der App gestartet: „Ohne Ticket“ kennzeichnet sie. */
  outside: boolean
}

/**
 * Außerhalb der App gestartet: aus Claude Desktop oder VS Code (Herkunft, `entrypoint`),
 * oder sie läuft gerade in einem fremden Terminal (Ort *Terminal*, wie bei
 * `runsElsewhere`). Eine CLI-Session, die nicht mehr läuft, lässt sich nicht
 * unterscheiden; ihr fehlt der Hinweis.
 */
export function startedOutside(facts: CostSessionFacts | undefined): boolean {
  return facts?.origin === 'app' || facts?.origin === 'vscode' || facts?.location === 'terminal'
}

/** Die Hinweise einer Session in fester Folge. */
export function sessionNotes(context: CostContext, id: SessionId): SessionNote[] {
  const { data, usage } = context
  const words = m().costs.notes
  const place = data.assignment.sessions[id]
  const session = usage.get(id)
  const notes: SessionNote[] = []
  const add = (key: SessionNoteKey, text: string) => notes.push({ key, text })
  if (place && place.tickets.length > 1) add('shared', words.shared(place.tickets.length))
  if (place?.startedFrom) add('startedFrom', words.startedFrom(sessionName(data, place.startedFrom)))
  if (session?.metrics.subagents) add('subagents', words.subagents(session.metrics.subagents))
  if (session?.transcriptMissing) add('transcriptGone', words.transcriptGone)
  if (session && session.reported.kind !== 'missing') add('reported', words.reported)
  if (session?.reported.kind === 'includes-origin') add('includesOrigin', words.includesOrigin)
  if (startedOutside(data.names.sessions[id])) add('outside', words.outside)
  return notes
}

/** Eine Session als Zeile; der Anteil misst sich an `whole`. */
function sessionLine(context: CostContext, id: SessionId, whole: CostTotal): SessionLine {
  const { data, usage } = context
  const total = totalOf(context, [id])
  const facts = data.names.sessions[id]
  const session = usage.get(id)
  const line: SessionLine = {
    id,
    title: sessionName(data, id),
    total,
    share: moneyShare(total.money, whole.money),
    notes: sessionNotes(context, id),
    outside: startedOutside(facts)
  }
  if (facts?.status) line.status = facts.status
  if (session?.startedAt) line.startedAt = session.startedAt
  if (session?.runtime) line.runtime = session.runtime
  return line
}

/** Die Sessions `ids` mit Tokens im Zeitraum als Zeilen, die teuerste zuerst. */
export function sessionLines(context: CostContext, ids: readonly SessionId[], whole: CostTotal): SessionLine[] {
  const counted = new Set(totalOf(context, ids).ids)
  return [...new Set(ids)]
    .filter((id) => counted.has(id))
    .map((id) => sessionLine(context, id, whole))
    .sort((a, b) => b.total.money.usd - a.total.money.usd || b.total.money.tokens - a.total.money.tokens)
}

export type SessionColumn = 'title' | 'status' | 'start' | 'runtime' | 'tokens' | 'amount' | 'share' | 'action'

/** Was eine Spalte sortiert: ein unbekannter Preis oder eine fehlende Zeit steht zuletzt. */
export function amountValue(total: CostTotal): SortValue {
  return total.amount.kind === 'unknown' ? undefined : total.money.usd
}

const SESSION_VALUES: Record<SessionColumn, (line: SessionLine) => SortValue> = {
  title: (line) => line.title,
  status: (line) => line.status,
  start: (line) => (line.startedAt ? Date.parse(line.startedAt) : undefined),
  runtime: (line) => line.runtime?.ms,
  tokens: (line) => line.total.money.tokens,
  amount: (line) => amountValue(line.total),
  share: (line) => line.share,
  action: () => undefined
}

/** Die Spalten einer Sessiontabelle; mit `action` eine für „Mit Ticket verknüpfen“. */
export function sessionColumns(action: boolean): SortColumn<SessionColumn>[] {
  const words = m().costs.columns
  const columns: SortColumn<SessionColumn>[] = [
    { key: 'title', label: words.session, sortable: true, firstDirection: 'ascending' },
    { key: 'status', label: words.status, sortable: true, firstDirection: 'ascending' },
    { key: 'start', label: words.start, sortable: true },
    { key: 'runtime', label: words.runtime, sortable: true, align: 'end' },
    { key: 'tokens', label: words.tokens, sortable: true, align: 'end' },
    { key: 'amount', label: words.amount, sortable: true, align: 'end' },
    { key: 'share', label: words.share, sortable: true }
  ]
  return action ? [...columns, { key: 'action', label: words.action, hiddenLabel: true }] : columns
}

export function sortSessionLines(lines: readonly SessionLine[], state: SortState<SessionColumn>): SessionLine[] {
  return sortRows(lines, state, (line, key) => SESSION_VALUES[key](line))
}
