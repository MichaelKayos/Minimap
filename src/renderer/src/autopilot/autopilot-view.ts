/**
 * Was Knopf und Dialog „Autopilot“ aus dem Stand des Wächters zeigen
 * (always-on-agents/08, Spec Q20, Q32–Q34, Q36): der Zustand als Wort, dieselbe
 * Formel für Knopf und Untertitel, und die Abschnitte des Reiters „Tickets“.
 * Der Stand nennt Tickets nur als Pfad; Titel, Nummer und Typ kommen aus dem
 * Board. Reine Funktionen.
 */
import { failedResult, type AutopilotView, type RunOutcome } from '../../../shared/autopilot/runs'
import { ticketClaim } from '../../../shared/autopilot/queue'
import { startCause } from '../../../shared/autopilot/unattended-start'
import {
  PAUSE_AFTER_FAILURES,
  type AutopilotState,
  type FailedStart,
  type RetryOutcome
} from '../../../shared/autopilot/watch'
import type { Session } from '../../../shared/session'
import { blockerLabel, openBlockers, sessionLookup } from '../../../shared/workflow/board'
import { ticketLocation } from '../../../shared/workflow/markdown'
import type { Ticket, WorkflowConfig } from '../../../shared/workflow/model'
import { m } from '../composables/use-i18n'

/** Aus, angehalten (ein Fehler, rot, Q34) oder an (ohne Farbe). */
type AutopilotTone = 'off' | 'paused' | 'on'

/**
 * Der Zustand als Wort (Q20, Q32): „aus“; „angehalten“ mit Grund; an mit den
 * belegten Plätzen („1 von 1 läuft“, blau; läuft nichts, entfällt es, Q46)
 * und dem, was in der Auslöserspalte wartet („7 in Ready“, „Ready leer“).
 */
export interface AutopilotSummary {
  tone: AutopilotTone
  running: string | undefined
  queue: string | undefined
  reason: string | undefined
}

type Columns = readonly Pick<WorkflowConfig['columns'][number], 'id' | 'title'>[]

/** Der Titel einer Spalte, ohne Titel ihre ID. */
export const columnTitleOf = (column: string, columns: Columns): string =>
  columns.find(({ id }) => id === column)?.title || column

/** Was in der Auslöserspalte wartet; ohne bekannten Stand nichts. */
function queueText(view: AutopilotState, columns: Columns): string | undefined {
  const { trigger } = view
  if (!view.known || !trigger) return undefined
  const words = m().autopilot
  if (trigger.kind === 'none') return words.noColumn[trigger.reason]
  const title = columnTitleOf(trigger.column, columns)
  return view.pickable.length ? words.inColumn(view.pickable.length, title) : words.columnEmpty(title)
}

/** Die Formel für Knopf und Untertitel; `undefined`, solange es keinen Stand gibt. */
export function autopilotSummary(view: AutopilotState | undefined, columns: Columns): AutopilotSummary | undefined {
  if (!view) return undefined
  const words = m().autopilot
  if (view.runningHeadless) return { tone: 'off', reason: words.runningHeadless, queue: undefined, running: undefined }
  if (!view.on) return { tone: 'off', running: undefined, queue: undefined, reason: undefined }
  if (view.paused) {
    return { tone: 'paused', running: undefined, queue: undefined, reason: words.pausedReason(PAUSE_AFTER_FAILURES) }
  }
  return {
    tone: 'on',
    running: view.running > 0 ? words.running(view.running, view.concurrency) : undefined,
    queue: view.syncProblem
      ? words.syncProblem[view.syncProblem]
      : view.waitingReview
        ? words.waitingReview(view.waitingReview)
        : queueText(view, columns),
    reason: undefined
  }
}

/** Die Klasse der Farbe eines Ergebnisses (Q34): Fehler rot, *braucht dich* und *wartet auf Entscheidung* amber, *läuft* blau, sonst keine. */
export function resultTone(result: RunOutcome): string | undefined {
  if (result === 'running') return 'status-running'
  if (result === 'needs-you' || result === 'question-open' || result === 'deciding') return 'status-needs-you'
  if (result === 'prepare-failed' || result === 'start-failed' || result === 'check-red') return 'status-failed'
  return undefined
}

type RetryReason = Extract<RetryOutcome, { reason: unknown }>['reason']

/** Warum „Erneut starten“ keinen Start versuchte, die Wörter in `autopilot.tickets.refused`. */
export type RefusalWord = 'starting' | 'no-window' | 'working' | 'unknown' | 'worktree-missing'

/**
 * Je Grund das Wort oder keins. Fehlstarts brauchen keins: Ursache, Zeit und
 * Ausgabe stehen danach im Stand (`stuck`). Eine Tabelle über alle Gründe,
 * damit ein neuer Grund beim Übersetzen auffällt.
 */
const REFUSALS: Record<RetryReason, RefusalWord | undefined> = {
  starting: 'starting',
  'no-window': 'no-window',
  working: 'working',
  unknown: 'unknown',
  'worktree-missing': 'worktree-missing',
  'ticket-unreadable': undefined,
  'wrong-type': undefined,
  'no-template': undefined,
  'no-move': undefined,
  'worktree-unavailable': undefined,
  'worktree-failed': undefined,
  'prepare-failed': undefined,
  'ticket-copy-failed': undefined,
  'start-failed': undefined,
  'link-failed': undefined
}

/** Das Wort für ein „Erneut starten“, das nichts startete und nichts im Stand hinterlässt. */
export function refusalWord(outcome: RetryOutcome): RefusalWord | undefined {
  return 'reason' in outcome ? REFUSALS[outcome.reason] : undefined
}

/** Ein Ticket, wie eine Zeile es nennt: „alpha #02 Titel“, mit „Bug“ bei einem Bug. */
export interface TicketLabel {
  path: string
  feature: string
  number: string
  title: string
  bug: boolean
}

/** Das Ticket aus dem Board; ohne es aus dem Pfad (`ticketLocation`) und dem Titel des Laufs. */
export function ticketLabel(path: string, tickets: readonly Ticket[], title?: string): TicketLabel {
  const found = tickets.find((ticket) => ticket.path === path)
  if (found)
    return { path, feature: found.feature, number: found.number, title: found.title, bug: found.type === 'bug' }
  const location = ticketLocation(path)
  if (!location) return { path, feature: '', number: '', title: title ?? path, bug: false }
  const { feature, number, file } = location
  return { path, feature, number, title: title ?? file.replace(/\.md$/i, ''), bug: false }
}

export interface StuckRow {
  label: TicketLabel
  worktree: string | undefined
  /** Das Ergebnis als Wort (Q33): *Vorbereitung gescheitert*, *Start gescheitert*, sonst *hängengeblieben*. */
  result: RunOutcome
  /** Nach einem Fehlstart seine Ursache als Wort aus dem Katalog (Q78, `causeWord`). */
  cause: string | undefined
  /** Die Befehle oder Dateien, die die Ursache betrifft (Q82), als Liste unter dem Wort. */
  affected: string[] | undefined
  at: number | undefined
  /** Nur echte Ausgabe von Git, den Befehlen der Vorbereitung oder Claude. */
  output: string | undefined
}

/**
 * Eine Zeile unter „In Arbeit“, ohne Zeit (Q45); `fresh`: Der Lauf begann vor
 * weniger als `FRESH_MS`, die Zeile sagt „gerade“.
 */
export interface WorkingRow {
  label: TicketLabel
  /** `deciding`: angehalten, bis der Nutzer die Entscheidung des Agenten beantwortet (Q94). */
  status: 'needs-you' | 'deciding' | 'running' | 'starting' | 'free' | 'unknown'
  assigned?: true
  worktree: string | undefined
  session: Session | undefined
  fresh: boolean
}

/** So lange gilt ein abgeholtes Ticket als frisch (Q45): eine Minute, wie „jetzt“ in den relativen Zeiten. */
const FRESH_MS = 60_000

export interface BlockedRow {
  label: TicketLabel
  blockers: string
}

export interface RecentRow {
  cleanedAt?: number | undefined
  label: TicketLabel
  result: RunOutcome
  start: number
  end: number
}

/**
 * Die Abschnitte des Reiters „Tickets“, was dich braucht, zuerst (Q33).
 * `missing`: in der Auslöserspalte, aber ihr Worktree fehlt (`worktree-missing`);
 * sie stehen unter „Hängengeblieben“ ohne „Erneut starten“, frei werden sie im
 * Reiter „Worktrees“ (Q37).
 */
interface TicketSections {
  stuck: StuckRow[]
  missing: TicketLabel[]
  working: WorkingRow[]
  next: TicketLabel[]
  blocked: BlockedRow[]
  recent: RecentRow[]
}

/** So viele abgeschlossene Läufe zeigt „Letzte Läufe“ höchstens. */
const RECENT = 8

const WORKING_ORDER: readonly WorkingRow['status'][] = [
  'needs-you',
  'deciding',
  'running',
  'starting',
  'free',
  'unknown'
]

/** Was die Abschnitte außer Stand, Board und Sessions brauchen. */
interface SectionContext {
  /** Für „gerade“ (Q45); ohne steht es nie da. */
  now?: number | undefined
  /** `WorkflowSnapshot.doneInMain`: Blocker zählen wie beim Wächter nur im Hauptordner als erledigt (Q50). */
  doneInMain?: readonly string[] | undefined
}

function blockersOf(path: string, tickets: readonly Ticket[], doneInMain: readonly string[]): string {
  const found = tickets.find((ticket) => ticket.path === path)
  if (!found) return ''
  return openBlockers(found, tickets, doneInMain).map(blockerLabel).join(', ')
}

/** Wann das Ticket hängenblieb: der Fehlstart, sonst das Ende seines letzten abgeschlossenen Laufs. */
function stuckSince(view: AutopilotView, ticket: string): number | undefined {
  return view.runs.findLast((run) => run.ticket === ticket && run.end !== undefined)?.end
}

/** Das Wort ohne Fehlstart: *Check rot*, wenn der letzte Lauf so endete (Q41), sonst *hängengeblieben*. */
function stuckResult(view: AutopilotView, ticket: string): RunOutcome {
  const result = view.runs.findLast((run) => run.ticket === ticket)?.result
  return result === 'question-open' || result === 'check-red' ? result : 'stuck'
}

/** Die Ursache eines Fehlstarts als Wort (Q78): bei `worktree-failed` der Grund von Git, sonst `startCause`. */
export function causeWord(failed: FailedStart): string | undefined {
  if (failed.reason === 'no-window') return undefined
  const words = m()
  if (failed.reason === 'worktree-failed' && failed.worktreeReason)
    return words.failures.newSession.worktreeReasons[failed.worktreeReason]
  return words.autopilot.tickets.causes[startCause({ ...failed, reason: failed.reason })]
}

function stuckRows(view: AutopilotView, tickets: readonly Ticket[]): StuckRow[] {
  return view.stuck.map(({ ticket, worktree, failed, syncProblem }) => ({
    label: ticketLabel(ticket, tickets),
    worktree,
    result: failed ? failedResult(failed.reason) : stuckResult(view, ticket),
    cause: syncProblem ? m().autopilot.syncProblem[syncProblem] : failed && causeWord(failed),
    affected: failed?.affected,
    at: failed?.at ?? stuckSince(view, ticket),
    output: failed?.output
  }))
}

function assignedStatus(session: Session | undefined): WorkingRow['status'] {
  if (!session?.location || session.location === 'nowhere' || session.status === 'ended') return 'unknown'
  return session.status ?? 'unknown'
}

/** Auch eine außerhalb des Autopiloten verknüpfte Session kann das Ticket halten. */
function assignedRows(
  view: AutopilotView,
  tickets: readonly Ticket[],
  find: (id: string) => Session | undefined,
  listed: Set<string>
) {
  const rows: WorkingRow[] = []
  for (const { ticket, reason } of view.held) {
    if (listed.has(ticket) || (reason !== 'live' && reason !== 'unknown')) continue
    const linked = tickets.find((one) => one.path === ticket)
    const session = linked && ticketClaim(linked, find)?.session
    rows.push({
      label: ticketLabel(ticket, tickets),
      assigned: true,
      session,
      status: assignedStatus(session),
      worktree: session?.worktree,
      fresh: false
    })
    listed.add(ticket)
  }
  return rows
}

const OPEN_STATUSES = ['running', 'needs-you', 'deciding'] as const

/** Der Status der Session, solange sie arbeitet, sonst das Ergebnis des Laufs; `undefined`, wenn er nicht arbeitet. */
function workingStatus(session: Session | undefined, result: RunOutcome) {
  const status = session?.status === 'running' || session?.status === 'needs-you' ? session.status : result
  return OPEN_STATUSES.find((open) => open === status)
}

/**
 * In Arbeit: die offenen Läufe (*läuft*, *braucht dich*, *wartet auf Entscheidung*) mit dem Status ihrer
 * Session, dazu die Tickets, deren Start gerade läuft; *braucht dich* zuerst.
 * Nicht `claimed`: Dort stehen auch Tickets in der Prüfspalte.
 */
function workingRows(
  view: AutopilotView,
  tickets: readonly Ticket[],
  sessions: readonly Session[],
  { skip, now }: { skip: ReadonlySet<string>; now: number | undefined }
): WorkingRow[] {
  const find = sessionLookup(sessions)
  const open = view.runs.filter((run) => run.end === undefined && !skip.has(run.ticket))
  const rows: WorkingRow[] = open.flatMap((run) => {
    const session = run.sessionId === undefined ? undefined : find(run.sessionId)
    const status = workingStatus(session, run.result)
    if (!status) return []
    const label = ticketLabel(run.ticket, tickets, run.title)
    const fresh = now !== undefined && now - run.start < FRESH_MS
    return [{ label, status, worktree: run.worktree, session, fresh }]
  })
  const listed = new Set([...skip, ...rows.map(({ label }) => label.path)])
  rows.push(...assignedRows(view, tickets, find, listed))
  const starting = view.starting
    .filter((ticket) => !listed.has(ticket))
    .map((ticket): WorkingRow => ({
      label: ticketLabel(ticket, tickets),
      status: 'starting',
      worktree: undefined,
      session: undefined,
      fresh: false
    }))
  return [...rows, ...starting].sort((a, b) => WORKING_ORDER.indexOf(a.status) - WORKING_ORDER.indexOf(b.status))
}

/** Die Abschnitte aus Stand, Board und Sessions; siehe `TicketSections`. */
export function ticketSections(
  view: AutopilotView,
  tickets: readonly Ticket[],
  sessions: readonly Session[],
  { now, doneInMain = [] }: SectionContext = {}
): TicketSections {
  const stuck = stuckRows(view, tickets)
  const stuckPaths = new Set(stuck.map(({ label }) => label.path))
  const missing = view.held
    .filter(({ ticket, reason }) => reason === 'worktree-missing' && !stuckPaths.has(ticket))
    .map(({ ticket }) => ticketLabel(ticket, tickets))
  const above = new Set([...stuckPaths, ...missing.map(({ path }) => path)])
  const working = workingRows(view, tickets, sessions, { skip: above, now })
  const shown = new Set([...above, ...working.map(({ label }) => label.path)])
  const recent = view.runs
    .filter((run) => run.end !== undefined && !shown.has(run.ticket))
    .reverse()
    .slice(0, RECENT)
    .map((run) => ({
      label: ticketLabel(run.ticket, tickets, run.title),
      result: run.result,
      ...(run.cleanedAt !== undefined && { cleanedAt: run.cleanedAt }),
      start: run.start,
      end: run.end ?? run.start
    }))
  return {
    stuck,
    missing,
    working,
    next: view.pickable.map(({ ticket }) => ticketLabel(ticket, tickets)),
    blocked: view.held
      .filter(({ reason }) => reason === 'blocked')
      .map(({ ticket }) => ({
        label: ticketLabel(ticket, tickets),
        blockers: blockersOf(ticket, tickets, doneInMain)
      })),
    recent
  }
}
