/**
 * Was Knopf und Dialog „Autopilot“ aus dem Stand des Wächters zeigen
 * (always-on-agents/08, Spec Q20, Q32–Q34, Q36): der Zustand als Wort, dieselbe
 * Formel für Knopf und Untertitel, und die Abschnitte des Reiters „Tickets“.
 * Der Stand nennt Tickets nur als Pfad; Titel, Nummer und Typ kommen aus dem
 * Board. Reine Funktionen.
 */
import {
  failedResult,
  type AutopilotRunView,
  type AutopilotView,
  type RunOutcome
} from '../../../shared/autopilot/runs'
import type { RetryOutcome } from '../../../shared/autopilot/retry'
import { sameRun } from '../../../shared/autopilot/run-limit'
import type { RunQuestion } from '../../../shared/autopilot/run-waits'
import type { FailureKind } from '../../../shared/failure'
import type { HoldReason } from '../../../shared/autopilot/queue'
import { ticketClaim } from '../../../shared/workflow/ticket-claim'
import { runWord } from '../../../shared/autopilot/run-word'
import { isAccountStop } from '../../../shared/cli-calls/types'
import { startCause } from '../../../shared/autopilot/unattended-start'
import {
  PAUSE_AFTER_FAILURES,
  type AutopilotState,
  type FailedStart,
  type HeldStart
} from '../../../shared/autopilot/watch'
import { isRunRefusal } from '../../../shared/cli-calls/types'
import type { Session } from '../../../shared/session'
import { blockerLabel, openBlockers, sessionLookup } from '../../../shared/workflow/board'
import { ticketLocation } from '../../../shared/workflow/markdown'
import type { Ticket, WorkflowConfig } from '../../../shared/workflow/model'
import { m } from '../composables/use-i18n'
import { limitWord } from '../util/limit-word'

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
  /** Er wartet auf ein Limit ohne Zeitpunkt, bis der Nutzer „Fortsetzen“ wählt (mehrere-konten/10). */
  held?: true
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

/** Warum er nichts holt, sonst, was in der Auslöserspalte wartet. */
function waitingText(view: AutopilotState, columns: Columns): string | undefined {
  const words = m().autopilot
  if (view.account) return `${m().status.session['needs-you']} · ${words.tickets.causes[view.account]}`
  if (view.limit) return words.waitingLimit(limitWord(view.limit))
  if (view.syncProblem) return words.syncProblem[view.syncProblem]
  return view.waitingReview ? words.waitingReview(view.waitingReview) : queueText(view, columns)
}

/** Die Formel für Knopf und Untertitel; `undefined`, solange es keinen Stand gibt. */
export function autopilotSummary(view: AutopilotState | undefined, columns: Columns): AutopilotSummary | undefined {
  if (!view) return undefined
  const words = m().autopilot
  if (view.runningHeadless) return { tone: 'off', reason: words.runningHeadless, queue: undefined, running: undefined }
  if (!view.on) return { tone: 'off', running: undefined, queue: undefined, reason: undefined }
  if (view.paused) {
    return {
      tone: 'paused',
      running: undefined,
      queue: undefined,
      reason: words.pausedReason[view.paused.reason](PAUSE_AFTER_FAILURES)
    }
  }
  return {
    tone: 'on',
    running: view.running > 0 ? words.running(view.running, view.concurrency) : undefined,
    queue: waitingText(view, columns),
    reason: undefined,
    ...(view.limit && view.limit.until === undefined && { held: true })
  }
}

/** Die Ergebnisse in Rot (Q34). */
const FAILED_RESULTS: readonly RunOutcome[] = ['prepare-failed', 'start-failed', 'check-red', 'limit-stopped']

/** Die Klasse der Farbe eines Ergebnisses (Q34): Fehler rot, *braucht dich* und *wartet auf Entscheidung* amber, *läuft* blau, sonst keine. */
export function resultTone(result: RunOutcome): string | undefined {
  if (result === 'running') return 'status-running'
  if (result === 'needs-you' || result === 'question-open' || result === 'deciding') return 'status-needs-you'
  return FAILED_RESULTS.includes(result) ? 'status-failed' : undefined
}

/** Das Ergebnis eines Laufs als Wort, mit der Art der Grenze (`runWord`). */
export const resultWord = (run: Pick<AutopilotRunView, 'result' | 'limit'>): string => runWord(m().status, run)

type RetryReason = Extract<RetryOutcome, { reason: unknown }>['reason']

/** Warum „Erneut starten“ keinen Start versuchte, die Wörter in `autopilot.tickets.refused`. */
export type RefusalWord =
  | 'starting'
  | 'no-window'
  | 'working'
  | 'unknown'
  | 'diverged'
  | 'worktree-missing'
  | HeldStart['reason']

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
  diverged: 'diverged',
  workflow: 'workflow',
  journal: 'journal',
  'worktree-missing': 'worktree-missing',
  'ticket-unreadable': undefined,
  'wrong-type': undefined,
  'no-template': undefined,
  'no-move': undefined,
  'worktrees-unreadable': undefined,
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
  /** Das Ergebnis als Wort (Q33): *Vorbereitung gescheitert*, *Start gescheitert*, sonst wie `stuckResult`. */
  result: RunOutcome
  limit?: AutopilotRunView['limit']
  /** Nach einem Fehlstart seine Ursache als Wort aus dem Katalog (Q78, `causeWord`), sonst `unsentWord`. */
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
  /** `halted`: Seine Session ruht für eine Fastlane (workflows/90). */
  status: 'needs-you' | 'deciding' | 'running' | 'halted' | 'starting' | 'free' | 'unknown'
  assigned?: true
  worktree: string | undefined
  session: Session | undefined
  /** Warum die freigegebene Entscheidung nicht hinausging, als Wort (`unsentWord`). */
  cause?: string | undefined
  /** Die offene Rückfrage in der Inbox, auf die der Lauf wartet (agent-inbox/13). */
  question?: RunQuestion | undefined
  fresh: boolean
  /** Der Lauf ist über der Zeitgrenze, sein Stopp scheiterte: der Satz mit Grund (laufgrenzen/05). */
  stopFailed?: string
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
  limit?: AutopilotRunView['limit']
  start: number
  end: number
}

/** Ein abholbares Ticket, das der Autopilot wegen eines Workflows nicht startet, mit dem Grund. */
export interface WorkflowHold {
  label: TicketLabel
  reason: HeldStart['reason']
}

/**
 * Die Abschnitte des Reiters „Tickets“, was dich braucht, zuerst (Q33).
 * `missing`: in der Auslöserspalte, aber ihr Worktree fehlt (`worktree-missing`);
 * sie stehen unter „Hängengeblieben“ ohne „Erneut starten“, frei werden sie im
 * Reiter „Worktrees“ (Q37). `heldByWorkflow`: abholbar, aber ein Workflow hält
 * das Ticket oder könnte es halten (`HeldStart`, workflows/28); sie stehen mit dem Grund unter „Als Nächstes“.
 */
interface TicketSections {
  stuck: StuckRow[]
  missing: TicketLabel[]
  working: WorkingRow[]
  next: TicketLabel[]
  heldByWorkflow: WorkflowHold[]
  blocked: BlockedRow[]
  recent: RecentRow[]
}

/** So viele abgeschlossene Läufe zeigt „Letzte Läufe“ höchstens. */
const RECENT = 8

const WORKING_ORDER: readonly WorkingRow['status'][] = [
  'needs-you',
  'deciding',
  'running',
  'halted',
  'starting',
  'free',
  'unknown'
]

/** Was die Abschnitte außer Stand, Board und Sessions brauchen. */
interface SectionContext {
  /** Die Pfade der angehaltenen Tickets (`StackView.haltedTickets`). */
  halted?: readonly string[] | undefined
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

/** Die Ergebnisse, die ein hängengebliebenes Ticket statt *hängengeblieben* nennt; *braucht dich* nach einer Frage oder Entscheidung ohne Fortsetzen (I9, agent-inbox/13). */
const STUCK_RESULTS: readonly RunOutcome[] = ['question-open', 'check-red', 'needs-you', 'limit-stopped']

/** Das Ergebnis ohne Fehlstart: das des letzten Laufs, wenn es zu `STUCK_RESULTS` gehört (Q41), sonst *hängengeblieben*. */
function stuckResult(view: AutopilotView, ticket: string): Pick<StuckRow, 'result' | 'limit'> {
  const last = view.runs.findLast((run) => run.ticket === ticket)
  if (!last || !STUCK_RESULTS.includes(last.result)) return { result: 'stuck' }
  return { result: last.result, ...(last.limit && { limit: last.limit }) }
}

/** Die Ursache eines Fehlstarts als Wort (Q78): bei `worktree-failed` der Grund von Git, sonst `startCause`. */
export function causeWord(failed: FailedStart): string | undefined {
  if (failed.reason === 'no-window') return undefined
  const words = m()
  if (failed.reason === 'worktree-failed' && failed.worktreeReason)
    return words.failures.newSession.worktreeReasons[failed.worktreeReason]
  return words.autopilot.tickets.causes[startCause({ ...failed, reason: failed.reason })]
}

/** Hielt das Konto den Start an (mehrere-konten/04): entfernt, doppelt oder abgemeldet. Dann braucht der Lauf den Nutzer; `cause` nennt den Grund. */
const failedWord = ({ reason, failure }: FailedStart): RunOutcome =>
  isAccountStop(failure) || failure === 'signed-out' || failure === 'rate-limited' ? 'needs-you' : failedResult(reason)

/** Warum die freigegebene Entscheidung des letzten Laufs nicht hinausging, als Wort (cli-aufrufe/53). */
function unsentWord(run: AutopilotRunView | undefined): string | undefined {
  if (run?.result !== 'needs-you' && run?.result !== 'stuck') return undefined
  return isRunRefusal(run.failure) ? m().failures.refusals[run.failure] : undefined
}

/** Die Ursache einer hängengebliebenen Zeile: das Problem mit Git, der Fehlstart, sonst die nicht gesendete Entscheidung. */
function stuckCause(view: AutopilotView, { ticket, failed, syncProblem }: AutopilotView['stuck'][number]) {
  if (syncProblem) return m().autopilot.syncProblem[syncProblem]
  return failed ? causeWord(failed) : unsentWord(view.runs.findLast((run) => run.ticket === ticket))
}

function stuckRows(view: AutopilotView, tickets: readonly Ticket[]): StuckRow[] {
  return view.stuck.map(({ ticket, worktree, failed, syncProblem }) => ({
    label: ticketLabel(ticket, tickets),
    worktree,
    ...(failed ? { result: failedWord(failed) } : stuckResult(view, ticket)),
    cause: stuckCause(view, { ticket, failed, syncProblem }),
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
    // Der Hauptprozess sagt, dass es gehalten ist; auch eine beendete Session kann noch weitermachen (remote-control/543).
    const session = linked && ticketClaim(linked, find, linked.sessions)?.session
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

/** Warum der Stopp des Laufs an der Zeitgrenze scheiterte, als Satz; ein seltener Grund ohne eigenes Wort als unbekannt. */
function stopFailedWord(view: AutopilotView, run: AutopilotRunView): string | undefined {
  const failure = view.stopFailures?.find((one) => sameRun(one, run))
  if (!failure) return undefined
  const { stopFailed, stopReasons } = m().autopilot.tickets
  const words: Partial<Record<FailureKind, string>> = stopReasons
  return stopFailed(words[failure.reason] ?? stopReasons.unexpected)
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
  { skip, now, halted = [] }: { skip: ReadonlySet<string> } & Pick<SectionContext, 'now' | 'halted'>
): WorkingRow[] {
  const find = sessionLookup(sessions)
  const open = view.runs.filter((run) => run.end === undefined && !skip.has(run.ticket))
  const rows: WorkingRow[] = open.flatMap((run) => {
    const session = run.sessionId === undefined ? undefined : find(run.sessionId)
    const status = halted.includes(run.ticket) ? 'halted' : workingStatus(session, run.result)
    if (!status) return []
    const label = ticketLabel(run.ticket, tickets, run.title)
    const fresh = now !== undefined && now - run.start < FRESH_MS
    const stopFailed = stopFailedWord(view, run)
    const waits = { cause: unsentWord(run), question: run.question }
    return [{ label, status, worktree: run.worktree, session, ...waits, fresh, ...(stopFailed && { stopFailed }) }]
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
  { now, halted, doneInMain = [] }: SectionContext = {}
): TicketSections {
  const stuck = stuckRows(view, tickets)
  const stuckPaths = new Set(stuck.map(({ label }) => label.path))
  const heldFor = (wanted: HoldReason) =>
    view.held.filter(({ reason }) => reason === wanted).map(({ ticket }) => ticketLabel(ticket, tickets))
  const missing = heldFor('worktree-missing').filter(({ path }) => !stuckPaths.has(path))
  const above = new Set([...stuckPaths, ...missing.map(({ path }) => path)])
  const working = workingRows(view, tickets, sessions, { skip: above, now, halted })
  const shown = new Set([...above, ...working.map(({ label }) => label.path)])
  const recent = view.runs
    .filter((run) => run.end !== undefined && !shown.has(run.ticket))
    .reverse()
    .slice(0, RECENT)
    .map((run) => ({
      label: ticketLabel(run.ticket, tickets, run.title),
      result: run.result,
      ...(run.limit && { limit: run.limit }),
      ...(run.cleanedAt !== undefined && { cleanedAt: run.cleanedAt }),
      start: run.start,
      end: run.end ?? run.start
    }))
  return {
    stuck,
    missing,
    working,
    next: view.pickable.map(({ ticket }) => ticketLabel(ticket, tickets)),
    heldByWorkflow: (['workflow', 'journal'] as const).flatMap((reason) =>
      heldFor(reason).map((label) => ({ label, reason }))
    ),
    blocked: heldFor('blocked').map((label) => ({ label, blockers: blockersOf(label.path, tickets, doneInMain) })),
    recent
  }
}
