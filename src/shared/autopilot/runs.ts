/**
 * Der Verlauf der Läufe (always-on-agents/07, Spec Q21, Q22, Q33, Q36): je
 * Lauf des Autopiloten Ticket, Session, Worktree, Start, Ende und Ergebnis als
 * Wort. Gespeichert je Ordner in `userData/autopilot-runs.json`
 * (`src/main/autopilot/runs-store.ts`), geschrieben vom Wächter
 * (`src/main/autopilot/watcher.ts`): ein Eintrag bei jedem Start (`startedRun`),
 * danach das Ergebnis aus dem, was er bei jeder Lesung sieht (`observedRuns`).
 * Die Struktur für `dreaming-and-agentic-improvement` beschreibt die Spec unter
 * „Verlauf der Läufe (Schnittstelle)“. Reine Funktionen; Zeit kommt als Parameter.
 */
import * as v from 'valibot'
import { prBinding, type PrBinding } from './pull-request'
import type { Session } from '../session'
import { orUndefined } from '../util/lenient'
import { checkRedCount, questionCount } from './check-red'
import { columnOf, isReviewColumn, sessionLookup } from '../workflow/board'
import type { Ticket, WorkflowConfig } from '../workflow/model'
import {
  failureFacts,
  storedFailureFacts,
  UNATTENDED_START_REASONS,
  type StartFailureFacts,
  type UnattendedStartReason,
  type UnattendedStartOutcome
} from './unattended-start'
import type { AutopilotState } from './watch'

/**
 * Die Ergebnisse eines Laufs, die Wörter in `status.autopilotRun` der Kataloge:
 * *läuft*, *in Prüfung*, *Check rot*, *braucht dich*, *wartet auf Entscheidung*,
 * *hängengeblieben*, *Vorbereitung gescheitert*, *Start gescheitert* (Q21, Q33, Q94).
 */
export const RUN_OUTCOMES = [
  'running',
  'in-review',
  'check-red',
  'question-open',
  'needs-you',
  'deciding',
  'stuck',
  'prepare-failed',
  'start-failed'
] as const

export type RunOutcome = (typeof RUN_OUTCOMES)[number]

/** Die Ergebnisse eines offenen Laufs, ohne Ende; jedes andere ist endgültig und hat ein Ende. */
const OPEN_OUTCOMES: readonly RunOutcome[] = ['running', 'needs-you', 'deciding']

/** So viele Läufe behält der Verlauf je Ordner, die neuesten. */
export const MAX_RUNS = 50

/**
 * Ein Lauf. Zeiten in ms seit 1970. `end` fehlt, solange der Lauf offen ist
 * (*läuft*, *braucht dich*). Bei einem gescheiterten Start: `reason` (der Grund
 * des Starts, genauer als das Wort), `output` (die Ausgabe des gescheiterten
 * Schritts, schon gekürzt), `failure` und `launched` wie beim Start. `manual`:
 * über „Erneut starten“ (Q36). `checkRedSeen`: wie viele Zeilen `**Check rot:**`
 * das Ticket schon hatte, als der Wächter es zum ersten Mal sah (fehlt: keine);
 * erst eine weitere macht den Lauf zu *Check rot* (Q41).
 */
export interface AutopilotRun extends StartFailureFacts {
  /** Der Pfad des Tickets, relativ zur Umgebung. */
  ticket: string
  /** Der Titel, sobald der Wächter das Ticket im Board sieht. */
  title?: string | undefined
  start: number
  end?: number | undefined
  result: RunOutcome
  reason?: UnattendedStartReason | undefined
  pullRequest?: PrBinding | undefined
  manual?: true | undefined
  cleanedAt?: number | undefined
  questionSeen?: number | undefined
  checkRedSeen?: number | undefined
}

/** Ein Lauf, wie die Oberfläche ihn bekommt: ohne die Ausgabe und `affected` (die zeigt „Hängengeblieben“) und ohne `checkRedSeen`. */
export type AutopilotRunView = Omit<AutopilotRun, 'output' | 'affected' | 'checkRedSeen' | 'questionSeen'>

/** Der Stand des Wächters mit den Läufen des Ordners, wie `autopilot.state` und `autopilot.changed` ihn liefern. */
export type AutopilotView = AutopilotState & { runs: AutopilotRunView[] }

const storedRun = v.object({
  ticket: v.pipe(v.string(), v.nonEmpty()),
  title: orUndefined(v.string()),
  start: v.number(),
  end: orUndefined(v.number()),
  result: v.picklist(RUN_OUTCOMES),
  reason: orUndefined(v.picklist(UNATTENDED_START_REASONS)),
  ...storedFailureFacts,
  pullRequest: orUndefined(prBinding),
  manual: orUndefined(v.literal(true)),
  cleanedAt: orUndefined(v.number()),
  questionSeen: orUndefined(v.pipe(v.number(), v.integer(), v.minValue(1))),
  checkRedSeen: orUndefined(v.pipe(v.number(), v.integer(), v.minValue(1)))
})

const capped = (runs: readonly AutopilotRun[]): AutopilotRun[] => runs.slice(-MAX_RUNS)

/** Liest den Verlauf eines Ordners; ungültige Einträge fallen weg, keine Liste gilt als leer. */
export function readAutopilotRuns(stored: unknown): AutopilotRun[] {
  if (!Array.isArray(stored)) return []
  return capped(
    stored.flatMap((entry) => {
      const parsed = v.safeParse(storedRun, entry)
      return parsed.success ? [parsed.output] : []
    })
  )
}

/** Der Verlauf für die Oberfläche. */
export function runsView(runs: readonly AutopilotRun[]): AutopilotRunView[] {
  return runs.map(
    ({ output: _output, affected: _affected, checkRedSeen: _seen, questionSeen: _questions, ...run }) => run
  )
}

/** Die Gründe, die als *Vorbereitung gescheitert* gelten: Worktree, Vorbereitung und die Kopie des Tickets hinein; die übrigen als *Start gescheitert*. */
const PREPARE_REASONS: readonly UnattendedStartReason[] = [
  'worktree-missing',
  'worktree-unavailable',
  'worktree-failed',
  'prepare-failed',
  'ticket-copy-failed'
]

/** Das Wort eines gescheiterten Starts: *Vorbereitung gescheitert* (`PREPARE_REASONS`), sonst *Start gescheitert*. */
export function failedResult(reason: UnattendedStartReason): RunOutcome {
  return PREPARE_REASONS.includes(reason) ? 'prepare-failed' : 'start-failed'
}

const isOpen = (run: AutopilotRun): boolean => run.end === undefined && OPEN_OUTCOMES.includes(run.result)

/**
 * Trägt einen Start ein. Gelungen: *läuft*, ohne Ende. Gescheitert: das Wort
 * (`failedResult`), Ende gleich Start, mit Grund und Ausgabe. `no-window` ist
 * kein Lauf (kein Fenster offen, der Wächter endet ohnehin). Ein offener Lauf
 * desselben Tickets endet als *hängengeblieben*: Je Ticket ist höchstens einer offen.
 */
export function startedRun(
  runs: readonly AutopilotRun[],
  ticket: string,
  result: UnattendedStartOutcome,
  { now, manual, pullRequest }: { now: number; manual: boolean; pullRequest?: PrBinding | undefined }
): readonly AutopilotRun[] {
  if ('reason' in result && result.reason === 'no-window') return runs
  const closed = runs.map((run) =>
    run.ticket === ticket && isOpen(run) ? { ...run, result: 'stuck' as const, end: now } : run
  )
  const added: AutopilotRun =
    'reason' in result
      ? {
          ticket,
          start: now,
          end: now,
          result: failedResult(result.reason),
          reason: result.reason,
          ...failureFacts(result)
        }
      : { ticket, sessionId: result.sessionId, worktree: result.worktree, start: now, result: 'running' }
  return capped([
    ...closed,
    { ...added, ...(pullRequest && { pullRequest }), ...(manual && { manual: true as const }) }
  ])
}

/** Was der Wächter bei einer Lesung sieht, für `observedRuns`. */
export interface RunObservation {
  workflow: WorkflowConfig
  /** Die geltenden Fassungen der Tickets, wie das Board sie zeigt; aus dem Worktree, wo der Orchestrator schreibt. */
  tickets: readonly Pick<Ticket, 'path' | 'title' | 'status' | 'stage' | 'comments'>[]
  sessions: readonly (Pick<Session, 'id' | 'status'> & Partial<Pick<Session, 'replaces'>>)[]
  /** Tickets, deren Session die Lesung noch nicht sehen kann: startend, gerade gestartet, nicht lesbar. */
  pending: readonly string[]
  /** Die Tickets, die die Warteschlange als hängengeblieben sieht (`AutopilotQueue.stuck`). */
  stuck: readonly string[]
  /**
   * Die Sessions mit offener Entscheidungsanmeldung (Q94): angehalten, bis der Nutzer antwortet. Ihr Lauf wartet
   * auf die Entscheidung, statt hängenzubleiben.
   */
  deciding?: readonly string[] | undefined
  /** Wann die Lesung begann: Läufe, die danach starteten, sieht sie noch nicht. */
  seenSince: number
  now: number
}

type ObservedSession = RunObservation['sessions'][number]
type FindSession = (id: string) => ObservedSession | undefined
type RunChange = Pick<AutopilotRun, 'result' | 'end'>

/**
 * Das neue Ergebnis eines offenen Laufs, `undefined` ohne Änderung. `seen`:
 * die Zeilen `**Check rot:**`, die schon vor dem Lauf da waren (Q41).
 */
function outcome(
  run: AutopilotRun,
  ticket: RunObservation['tickets'][number],
  { workflow, pending, stuck, deciding = [], now }: RunObservation,
  { find, seen, questions }: { find: FindSession; seen: number; questions: number }
): RunChange | undefined {
  if (reviewed(ticket, workflow)) return { result: 'in-review', end: now }
  if (questionCount(ticket.comments) > questions) return { result: 'question-open', end: now }
  if (checkRedCount(ticket.comments) > seen) return { result: 'check-red', end: now }
  if (pending.includes(run.ticket) || run.sessionId === undefined) return undefined
  const session = find(run.sessionId)
  if (deciding.includes(run.sessionId) && !isWorking(session)) return { result: 'deciding' }
  // Die Anmeldung endete, ohne dass die Session weiterarbeitet (abgelehnt, unklar): Der Lauf braucht dich (I9).
  if (run.result === 'deciding' && !isWorking(session)) return { result: 'needs-you' }
  return sessionOutcome(session, stuck.includes(run.ticket), now)
}

/** Arbeitet die Session gerade: Dann gilt ihr Status, auch während einer Entscheidungsanmeldung. */
const isWorking = (session: ObservedSession | undefined): boolean =>
  session?.status === 'running' || session?.status === 'needs-you'

/**
 * Das Ergebnis eines offenen Laufs nach dem Status seiner Session (`undefined`:
 * nicht gelistet); `queueStuck`: Die Warteschlange sieht das Ticket als hängengeblieben.
 */
function sessionOutcome(session: ObservedSession | undefined, queueStuck: boolean, now: number): RunChange | undefined {
  const stuck: RunChange = { result: 'stuck', end: now }
  if (!session) return stuck
  const { status } = session
  if (status === undefined) return undefined
  if (status === 'running' || status === 'needs-you') return { result: status }
  // Frei: hängengeblieben nur, wenn die Warteschlange das Ticket so sieht (Q13); sonst hält es etwa eine
  // andere Session, oder es steht wieder in der Auslöserspalte. Einen roten Check ohne die feste Zeile
  // `**Check rot:**` (Q41) erkennt der Verlauf nicht: hängengeblieben.
  if (status === 'free' && !queueStuck) return undefined
  return stuck
}

/**
 * Hat der Lauf sein Ende erreicht (Q7): das Ticket in einer Prüfspalte oder
 * geschlossen. Ohne Prüfspalte schließt die umsetzende Session das Ticket
 * selbst (Glossar, „Spalte“); mit Prüfspalte kann es zwischen zwei Lesungen
 * schon geprüft und geschlossen sein, oder der Wächter lief nicht (Q10).
 */
function reviewed(ticket: RunObservation['tickets'][number], workflow: WorkflowConfig): boolean {
  const column = columnOf(ticket, workflow)
  return isReviewColumn(column, workflow) || column === workflow.mapping.resolved
}

/**
 * Ein als *hängengeblieben* oder *Check rot* beendeter Lauf, dessen Session
 * das Ticket danach doch in die Prüfspalte brachte (etwa nach einer Antwort in
 * der freien Session): *in Prüfung*. Nur der letzte Lauf des Tickets und nur,
 * solange seine Session noch gelistet und nicht beendet ist.
 */
function lateReview(
  run: AutopilotRun,
  ticket: RunObservation['tickets'][number],
  { workflow, now }: RunObservation,
  find: FindSession
): RunChange | undefined {
  if ((run.result !== 'stuck' && run.result !== 'check-red') || run.sessionId === undefined) return undefined
  const session = find(run.sessionId)
  if (!session || session.status === 'ended') return undefined
  return reviewed(ticket, workflow) ? { result: 'in-review', end: now } : undefined
}

/**
 * Das Ergebnis der offenen Läufe aus einer Lesung, in dieser Reihenfolge:
 * Ticket in einer Prüfspalte oder geschlossen → *in Prüfung* mit Ende; eine
 * neue Zeile `**Check rot:**` unter „Comments“ → *Check rot* mit Ende; sonst
 * der Status der eigenen Session: *läuft* oder *braucht dich* ohne Ende;
 * beendet oder fort → *hängengeblieben* mit Ende; frei → *hängengeblieben* mit
 * Ende, wenn die Warteschlange das Ticket so sieht, sonst unverändert. Läufe,
 * deren Session die Lesung noch nicht sehen kann, und solche, deren Ticket das
 * Board nicht kennt, bleiben, wie sie sind. Ergänzt beim ersten Blick den
 * Titel und die Zahl der Zeilen `**Check rot:**`, die schon da sind.
 * Abgeschlossene Läufe ändern sich nicht, bis auf einen: `lateReview`. Ohne
 * Änderung dieselbe Liste.
 */
export function observedRuns(runs: readonly AutopilotRun[], observation: RunObservation): readonly AutopilotRun[] {
  const tickets = new Map(observation.tickets.map((ticket) => [String(ticket.path), ticket]))
  const find = sessionLookup(observation.sessions)
  const latest = new Map(runs.map((run) => [run.ticket, run]))
  const next = runs.map((run) => {
    const ticket = tickets.get(run.ticket)
    if (!ticket) return run
    if (isOpen(run)) return observedOpen(run, ticket, observation, find)
    const late = latest.get(run.ticket) === run ? lateReview(run, ticket, observation, find) : undefined
    return late ? { ...run, ...late } : run
  })
  return next.some((run, index) => run !== runs[index]) ? next : runs
}

/** Ein offener Lauf nach der Lesung, mit Titel; ohne Änderung derselbe Lauf. */
function observedOpen(
  run: AutopilotRun,
  ticket: RunObservation['tickets'][number],
  observation: RunObservation,
  find: FindSession
): AutopilotRun {
  const first = firstSight(run, ticket)
  const { checkRedSeen: seen = 0, questionSeen: questions = 0 } = first ?? run
  const result =
    run.start >= observation.seenSince ? undefined : outcome(run, ticket, observation, { find, seen, questions })
  const same = !result || (result.result === run.result && result.end === run.end)
  if (same && !first) return run
  return { ...run, ...first, ...result }
}

/**
 * Was der erste Blick auf das Ticket eines Laufs ergänzt (`undefined`: Er hat
 * es schon gesehen): den Titel und die Zeilen `**Check rot:**`, die schon da
 * sind, etwa aus einem früheren Lauf im selben Worktree (Q41).
 */
function firstSight(
  run: AutopilotRun,
  ticket: RunObservation['tickets'][number]
): Pick<AutopilotRun, 'title' | 'checkRedSeen' | 'questionSeen'> | undefined {
  if (run.title !== undefined) return undefined
  const seen = checkRedCount(ticket.comments)
  const questions = questionCount(ticket.comments)
  return { title: ticket.title, ...(seen && { checkRedSeen: seen }), ...(questions && { questionSeen: questions }) }
}
