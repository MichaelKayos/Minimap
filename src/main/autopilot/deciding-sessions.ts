/**
 * Was die Speicher der wartenden Läufe dem Wächter des Autopiloten sagen: Entscheidungsseiten (Q94) und Rückfragen aus
 * dem Ticket (agent-inbox/13). Die Speicher schreibt der Koordinator der Inbox.
 */
import type { AbsolutePath } from '../../shared/brands'
import { isRunRefusal } from '../../shared/cli-calls/types'
import type { AskedQuestion, HeldSession, UnsentDecision } from '../../shared/autopilot/run-waits'
import { finishedDecision, type AutopilotDecisionRun, type AutopilotDecisionRuns } from '../ports/autopilot-decisions'
import { finishedQuestion, type AutopilotQuestionRun, type AutopilotQuestionRuns } from '../ports/autopilot-questions'

type Decisions = Pick<AutopilotDecisionRuns, 'list'>
type Questions = Pick<AutopilotQuestionRuns, 'list'>

/**
 * Die Sessions mit offener Entscheidungsanmeldung oder Rückfrage der Umgebung (Q94): Ihr Lauf ist nicht beendet, die
 * Session wartet oder ist angehalten, bis der Nutzer antwortet. Für Warteschlange und Wächter des Autopiloten.
 */
export async function decidingSessions(
  decisions: Decisions,
  root: AbsolutePath,
  questions?: Questions
): Promise<readonly string[]> {
  const waiting = [
    ...(await decisions.list(root)).filter((run) => !finishedDecision(run)),
    ...((await questions?.list(root)) ?? []).filter((run) => !finishedQuestion(run))
  ]
  return waiting.map((run) => run.sessionId)
}

/** So lange nach dem Fortsetzen gilt eine Session als laufend, auch wenn die Liste sie noch nicht so zeigt. */
const RESUME_SHOWS_MS = 60_000

/** Eben mit Freigabe oder Antwort fortgesetzte Sessions, je Session nach ihrem letzten Fortsetzen. */
export async function resumedSessions(
  decisions: Decisions,
  root: AbsolutePath,
  questions: Questions,
  now: number
): Promise<readonly HeldSession[]> {
  const latest = new Map<string, number>()
  for (const { sessionId, phase, resumedAt } of [...(await decisions.list(root)), ...(await questions.list(root))])
    if (phase === 'resumed' && resumedAt !== undefined && resumedAt <= now)
      latest.set(sessionId, Math.max(latest.get(sessionId) ?? 0, resumedAt + RESUME_SHOWS_MS))
  return [...latest].flatMap(([sessionId, until]) => (until > now ? [{ sessionId, until }] : []))
}

/** Von den Läufen eines Speichers, was sicher nicht hinausging; je Session zählt nur ihr letzter Lauf. */
function unsentOf<Run extends Pick<AutopilotDecisionRun | AutopilotQuestionRun, 'sessionId' | 'phase' | 'failure'>>(
  runs: readonly Run[],
  idOf: (run: Run) => string
): UnsentDecision[] {
  const latest = new Map(runs.map((run) => [run.sessionId, run]))
  return [...latest.values()].flatMap((run) =>
    run.phase === 'uncertain' && run.failure && isRunRefusal(run.failure)
      ? [{ id: idOf(run), sessionId: run.sessionId, failure: run.failure }]
      : []
  )
}

/** Freigegebene Entscheidungen und Antworten, die sicher nicht hinausgingen (cli-aufrufe/53 und 57). */
export async function unsentDecisions(
  decisions: Decisions,
  root: AbsolutePath,
  questions?: Questions
): Promise<readonly UnsentDecision[]> {
  return [
    ...unsentOf(await decisions.list(root), ({ interactionId, startedAt }) => `${interactionId}:${startedAt}`),
    ...unsentOf((await questions?.list(root)) ?? [], ({ questionId }) => questionId)
  ]
}

const stateOf = (run: AutopilotQuestionRun): AskedQuestion['state'] => {
  if (run.phase === 'dismissed') return 'dismissed'
  return finishedQuestion(run) ? 'finished' : 'open'
}

/** Die gestellten Rückfragen der Umgebung, für den Verlauf der Läufe. */
export async function askedQuestions(questions: Questions, root: AbsolutePath): Promise<readonly AskedQuestion[]> {
  return (await questions.list(root)).map((run) => ({
    sessionId: run.sessionId,
    startedAt: run.startedAt,
    line: run.line,
    threadId: run.threadId,
    messageId: run.questionId,
    state: stateOf(run)
  }))
}
