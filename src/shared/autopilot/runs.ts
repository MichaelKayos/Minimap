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
  readFailureFacts,
  storedFailureFacts,
  UNATTENDED_START_REASONS,
  type StartFailureFacts,
  type UnattendedStartReason,
  type UnattendedStartOutcome
} from './unattended-start'
import { AUTOPILOT_LIMITS, sameRun, type RunLimit } from './run-limit'
import { runClockSchema } from './run-clock'
import { inHalt, runHaltSchema } from './run-halt'
import type { AutopilotState } from './watch'
import { askedLines, isWorking, settledWaits, waitOutcome, type RunQuestion, type RunWaits } from './run-waits'

/**
 * Die Ergebnisse eines Laufs, die Wörter in `status.autopilotRun` der Kataloge:
 * *läuft*, *in Prüfung*, *Check rot*, *braucht dich*, *wartet auf Entscheidung*,
 * *hängengeblieben*, *an Grenze gestoppt*, *Vorbereitung gescheitert*, *Start
 * gescheitert* (Q21, Q33, Q94, laufgrenzen/05).
 */
export const RUN_OUTCOMES = [
  'running',
  'in-review',
  'check-red',
  'question-open',
  'needs-you',
  'deciding',
  'stuck',
  'limit-stopped',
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
 * Schritts, schon gekürzt), `failure` und `launched` wie beim Start. Bei *braucht
 * dich* und *hängengeblieben* nennt `failure`, warum die freigegebene Entscheidung
 * nicht hinausging (cli-aufrufe/53), bis die Session wieder arbeitet. `manual`:
 * über „Erneut starten“ (Q36). `checkRedSeen`: wie viele Zeilen `**Check rot:**`
 * das Ticket schon hatte, als der Wächter es zum ersten Mal sah (fehlt: keine);
 * erst eine weitere macht den Lauf zu *Check rot* (Q41). `questionSeen`: ebenso für `**Frage:**`, dazu jede
 * gestellte (agent-inbox/13). `question`: die offene Rückfrage in der Inbox, solange der Lauf auf sie wartet.
 * `waitsSeen`: was er schon gezeigt hat und nicht noch einmal zeigt (`run-waits.ts`). `limit`: welche
 * Grenze ihn stoppte; bleibt auch, wenn `lateReview` das Ergebnis danach ändert.
 * `clock`: seine Arbeitszeit bis zur letzten Änderung (`run-clock.ts`); fehlt in einem Verlauf von vor dieser Regel.
 * `halt`: Minimap hält ihn für eine Fastlane an (`run-halt.ts`); `takenOver`: Der Nutzer führt seine Session weiter, für
 * eine Fastlane hält sie nicht mehr an.
 */
export interface AutopilotRun extends StartFailureFacts {
  /** Der Pfad des Tickets, relativ zur Umgebung. */
  ticket: string
  /** Der Titel, sobald der Wächter das Ticket im Board sieht. */
  title?: string | undefined
  start: number
  end?: number | undefined
  result: RunOutcome
  limit?: RunLimit | undefined
  clock?: v.InferOutput<typeof runClockSchema> | undefined
  halt?: v.InferOutput<typeof runHaltSchema> | undefined
  takenOver?: true | undefined
  reason?: UnattendedStartReason | undefined
  pullRequest?: PrBinding | undefined
  manual?: true | undefined
  cleanedAt?: number | undefined
  questionSeen?: number | undefined
  question?: RunQuestion | undefined
  waitsSeen?: string[] | undefined
  checkRedSeen?: number | undefined
}

/** Ein Lauf, wie die Oberfläche ihn bekommt: ohne die Ausgabe und `affected` (die zeigt „Hängengeblieben“) und ohne das Gedächtnis des Wächters. */
export type AutopilotRunView = Omit<
  AutopilotRun,
  'output' | 'affected' | 'checkRedSeen' | 'questionSeen' | 'waitsSeen' | 'clock' | 'halt' | 'takenOver'
>

/** Der Stand des Wächters mit den Läufen des Ordners, wie `autopilot.state` und `autopilot.changed` ihn liefern. */
export type AutopilotView = AutopilotState & { runs: AutopilotRunView[] }

const storedRun = v.object({
  ticket: v.pipe(v.string(), v.nonEmpty()),
  title: orUndefined(v.string()),
  start: v.number(),
  end: orUndefined(v.number()),
  result: v.picklist(RUN_OUTCOMES),
  limit: orUndefined(v.picklist(AUTOPILOT_LIMITS)),
  clock: orUndefined(runClockSchema),
  halt: orUndefined(runHaltSchema),
  takenOver: orUndefined(v.literal(true)),
  reason: orUndefined(v.picklist(UNATTENDED_START_REASONS)),
  ...storedFailureFacts,
  pullRequest: orUndefined(prBinding),
  manual: orUndefined(v.literal(true)),
  cleanedAt: orUndefined(v.number()),
  questionSeen: orUndefined(v.pipe(v.number(), v.integer(), v.minValue(1))),
  question: orUndefined(v.object({ threadId: v.string(), messageId: v.string() })),
  waitsSeen: orUndefined(v.array(v.string())),
  checkRedSeen: orUndefined(v.pipe(v.number(), v.integer(), v.minValue(1)))
})

/**
 * Höchstens `MAX_RUNS`, die ältesten fallen weg. Ein Grenzstopp, der der letzte
 * Lauf seines Tickets ist, bleibt vor anderen: Er hält das Ticket zurück (`holdAtLimit`).
 * Ein offener letzter Lauf fällt nie weg, sonst entginge er der Zeitgrenze.
 */
function capped(runs: readonly AutopilotRun[]): AutopilotRun[] {
  const latest = new Map(runs.map((run) => [run.ticket, run]))
  const old = runs.slice(0, -1).filter((run) => run.end !== undefined || latest.get(run.ticket) !== run)
  const holds = (run: AutopilotRun) => run.result === 'limit-stopped' && latest.get(run.ticket) === run
  const spare = [...old.filter((run) => !holds(run)), ...old.filter(holds)]
  const dropped = new Set(spare.slice(0, Math.max(0, runs.length - MAX_RUNS)))
  return runs.filter((run) => !dropped.has(run))
}

/** Liest den Verlauf eines Ordners; ungültige Einträge fallen weg, keine Liste gilt als leer. */
export function readAutopilotRuns(stored: unknown): AutopilotRun[] {
  if (!Array.isArray(stored)) return []
  return capped(
    stored.flatMap((entry) => {
      const parsed = v.safeParse(storedRun, entry)
      return parsed.success ? [readFailureFacts(parsed.output)] : []
    })
  )
}

/** Der Verlauf für die Oberfläche. */
export function runsView(runs: readonly AutopilotRun[]): AutopilotRunView[] {
  return runs.map(
    ({
      output: _output,
      affected: _affected,
      checkRedSeen: _red,
      questionSeen: _asked,
      waitsSeen: _shown,
      clock: _clock,
      halt: _halt,
      takenOver: _taken,
      ...run
    }) => run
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

export const isOpenRun = (run: AutopilotRun): boolean => run.end === undefined && OPEN_OUTCOMES.includes(run.result)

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
    run.ticket === ticket && isOpenRun(run) ? { ...run, result: 'stuck' as const, end: now } : run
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
      : {
          ticket,
          sessionId: result.sessionId,
          worktree: result.worktree,
          start: now,
          result: 'running',
          clock: { worked: 0, at: now, working: true }
        }
  return capped([
    ...closed,
    { ...added, ...(pullRequest && { pullRequest }), ...(manual && { manual: true as const }) }
  ])
}

/** Beendet den Lauf nach einem gelungenen Stopp an der Grenze; ist er nicht mehr offen, bleibt die Liste dieselbe. */
export function limitStopped(
  runs: readonly AutopilotRun[],
  stopped: Pick<AutopilotRun, 'ticket' | 'start'>,
  limit: RunLimit,
  now: number
): readonly AutopilotRun[] {
  const at = runs.findIndex((run) => sameRun(run, stopped) && isOpenRun(run))
  return at < 0
    ? runs
    : runs.map((run, index) => (index === at ? { ...run, result: 'limit-stopped' as const, limit, end: now } : run))
}

/** Was der Wächter bei einer Lesung sieht, für `observedRuns`. */
export interface RunObservation extends RunWaits {
  workflow: WorkflowConfig
  /** Die geltenden Fassungen der Tickets, wie das Board sie zeigt; aus dem Worktree, wo der Orchestrator schreibt. */
  tickets: readonly Pick<Ticket, 'path' | 'title' | 'status' | 'stage' | 'comments'>[]
  sessions: readonly (Pick<Session, 'id' | 'status'> & Partial<Pick<Session, 'replaces' | 'waitingFor'>>)[]
  /** Tickets, deren Session die Lesung noch nicht sehen kann: startend, gerade gestartet, nicht lesbar. */
  pending: readonly string[]
  /** Die Tickets, die die Warteschlange als hängengeblieben sieht (`AutopilotQueue.stuck`). */
  stuck: readonly string[]
  /** Wann die Lesung begann: Läufe, die danach starteten, sieht sie noch nicht. */
  seenSince: number
  now: number
}

type ObservedSession = RunObservation['sessions'][number]
type FindSession = (id: string) => ObservedSession | undefined
type RunChange = Pick<AutopilotRun, 'result' | 'end' | 'failure' | 'question' | 'waitsSeen'>

/**
 * Das neue Ergebnis eines offenen Laufs, `undefined` ohne Änderung. `seen`:
 * die Zeilen `**Check rot:**`, die schon vor dem Lauf da waren (Q41).
 */
function outcome(
  run: AutopilotRun,
  ticket: RunObservation['tickets'][number],
  observation: RunObservation,
  { find, seen, questions }: { find: FindSession; seen: number; questions: number }
): RunChange | undefined {
  const { workflow, pending, stuck, now } = observation
  if (reviewed(ticket, workflow)) return { result: 'in-review', end: now }
  if (observation.asking?.some(({ sessionId }) => sessionId === run.sessionId)) return undefined
  if (questionCount(ticket.comments) > questions) return { result: 'question-open', end: now }
  if (checkRedCount(ticket.comments) > seen) return { result: 'check-red', end: now }
  if (pending.includes(run.ticket) || run.sessionId === undefined || inHalt(run)) return undefined
  const session = find(run.sessionId)
  return (
    waitOutcome(run, session, observation) ?? {
      ...sessionOutcome(run, session, { queueStuck: stuck.includes(run.ticket), now }),
      ...settledWaits(run, session, observation)
    }
  )
}

/**
 * Das Ergebnis eines offenen Laufs nach dem Status seiner Session (`undefined`:
 * nicht gelistet); `queueStuck`: Die Warteschlange sieht das Ticket als hängengeblieben.
 */
function sessionOutcome(
  run: AutopilotRun,
  session: ObservedSession | undefined,
  { queueStuck, now }: { queueStuck: boolean; now: number }
): RunChange {
  const stuck: RunChange = { result: 'stuck', end: now }
  const unchanged: RunChange = { result: run.result }
  if (!session) return stuck
  const { status } = session
  if (status === undefined) return unchanged
  // Braucht der Lauf dich schon und wartet die Session nur auf eine Antwort, bleibt sein Grund stehen.
  if (status === 'needs-you' && run.result === status && !isWorking(session)) return unchanged
  if (status === 'running' || status === 'needs-you') return { result: status, failure: undefined }
  // Frei: hängengeblieben nur, wenn die Warteschlange das Ticket so sieht (Q13); sonst hält es etwa eine
  // andere Session, oder es steht wieder in der Auslöserspalte. Einen roten Check ohne die feste Zeile
  // `**Check rot:**` (Q41) erkennt der Verlauf nicht: hängengeblieben.
  if (status === 'free' && !queueStuck) return unchanged
  return stuck
}

/**
 * Hat der Lauf sein Ende erreicht (Q7): das Ticket in einer Prüfspalte oder
 * geschlossen. Ohne Prüfspalte schließt die umsetzende Session das Ticket
 * selbst (Glossar, „Spalte“); mit Prüfspalte kann es zwischen zwei Lesungen
 * schon geprüft und geschlossen sein, oder der Wächter lief nicht (Q10).
 */
export function reviewed(ticket: RunObservation['tickets'][number], workflow: WorkflowConfig): boolean {
  const column = columnOf(ticket, workflow)
  return isReviewColumn(column, workflow) || column === workflow.mapping.resolved
}

/** Die Enden, nach denen dieselbe Session das Ticket noch in die Prüfung bringen kann. */
const LATE_OUTCOMES: readonly RunOutcome[] = ['stuck', 'check-red', 'limit-stopped']

/**
 * Ein als *hängengeblieben*, *Check rot* oder *an Grenze gestoppt* beendeter Lauf, dessen Session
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
  if (!LATE_OUTCOMES.includes(run.result) || run.sessionId === undefined) return undefined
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
 * deren Session die Lesung noch nicht sehen kann oder für eine Fastlane ruht (`inHalt`), bleiben, wie sie sind. Kennt
 * das Board das Ticket nicht mehr, zählt nur die Session (`withoutTicket`). Ergänzt beim ersten Blick den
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
    if (!ticket) return withoutTicket(run, observation, find)
    if (isOpenRun(run)) return observedOpen(run, ticket, observation, find)
    const late = latest.get(run.ticket) === run ? lateReview(run, ticket, observation, find) : undefined
    return late ? { ...run, ...late } : run
  })
  return next.some((run, index) => run !== runs[index]) ? next : runs
}

/**
 * Ein Lauf, dessen Ticket das Board nicht mehr kennt: *hängengeblieben*, sobald seine Session beendet oder fort ist,
 * sonst bliebe er für immer offen. Lebt sie noch, ist ihr Status unbekannt, wartet eine Entscheidung
 * oder Rückfrage oder wurde sie eben fortgesetzt, bleibt er.
 */
function withoutTicket(
  run: AutopilotRun,
  { pending, deciding = [], resumed = [], asking = [], seenSince, now }: RunObservation,
  find: FindSession
): AutopilotRun {
  if (!isOpenRun(run) || run.sessionId === undefined || run.start >= seenSince || inHalt(run)) return run
  const held = [...deciding, ...[...resumed, ...asking].map(({ sessionId }) => sessionId)]
  if (pending.includes(run.ticket) || held.includes(run.sessionId)) return run
  const session = find(run.sessionId)
  return session && session.status !== 'ended' ? run : { ...run, result: 'stuck', end: now }
}

/** Ein offener Lauf nach der Lesung, mit Titel; ohne Änderung derselbe Lauf. */
function observedOpen(
  run: AutopilotRun,
  ticket: RunObservation['tickets'][number],
  observation: RunObservation,
  find: FindSession
): AutopilotRun {
  const first = firstSight(run, ticket)
  const { checkRedSeen: seen = 0, questionSeen = 0 } = first ?? run
  const questions = Math.max(questionSeen, askedLines(run, observation.asked))
  const result =
    run.start >= observation.seenSince ? undefined : outcome(run, ticket, observation, { find, seen, questions })
  const next: AutopilotRun = {
    ...run,
    // Die Unterhaltung nennt nur, wer gerade auf sie wartet.
    ...(result && { question: undefined, ...result }),
    ...first,
    ...(questions && { questionSeen: questions })
  }
  // Ein Feld auf `undefined` fehlt auch im Gespeicherten: Der Vergleich über JSON sieht es ebenso.
  return JSON.stringify(next) === JSON.stringify(run) ? run : next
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
