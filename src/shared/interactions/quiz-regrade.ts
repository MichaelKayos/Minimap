/**
 * Neubewertung eines abgegebenen Versuchs (agent-driven-interactions/32; fuehrung.md, Selbstbestimmung: „geprüfte
 * Neubewertung bei neuer Version“; leselast.md: „Bei Fehlern Fragenversion sperren und Neubewertung transparent
 * machen“). Rein und ohne Wurf.
 *
 * - Korrigiert der Agent Lösung oder Beleg, kommt das als neue Fassung (update_interaction). Ein Versuch einer
 *   früheren Fassung lässt sich dann ausdrücklich neu bewerten: dieselben Antworten gegen die neue Fassung und ihren
 *   Schlüssel, bewertet nur über `scoreAttempt` (27), ohne zweite Bewertung.
 * - Die Bewertung bei der Abgabe bleibt unverändert (27: „ein neuer Schlüssel überschreibt keine abgeschlossenen
 *   Versuche“); die Neubewertung steht daneben mit Fassung und Fingerabdruck, höchstens eine je Schlüssel.
 * - Aufgaben, die die neue Fassung nicht mehr hat, fallen aus der Folge; die übrigen behalten ihre Antwort.
 * - Geteilt wird weiterhin die Bewertung bei der Abgabe (29); die Neubewertung bleibt lokal.
 */
import type { FinishedAttempt, QuizRegrade, QuizScoreRecord } from './quiz-attempt'
import { MAX_REGRADES } from './quiz-attempt'
import type { Quiz } from './quiz-model'
import { quizKeyFingerprint, scoreAttempt, type QuizScore } from './quiz-scoring'
import { breach, refuse, type Refusal } from './reasons'

/** Die Bewertung ohne die Bindung, die der Versuch selbst trägt. */
export function recordOf(score: QuizScore): QuizScoreRecord {
  if (score.state === 'no_scorable_tasks') return { state: score.state }
  const { score: points, possible, tasks } = score
  return score.state === 'provisional'
    ? { state: 'provisional', score: points, possible, pending: score.pending, tasks }
    : { state: 'final', score: points, possible, verdict: score.verdict, tasks }
}

/** Ob ein Versuch an Fassung und Schlüssel des Quiz gebunden ist. */
const boundTo = (attempt: Pick<FinishedAttempt, 'quizVersion' | 'keyFingerprint'>, quiz: Quiz): boolean =>
  attempt.quizVersion === quiz.version && attempt.keyFingerprint === quizKeyFingerprint(quiz)

/** Die Neubewertung gegen Fassung und Schlüssel des Quiz, wenn es sie gibt. */
export const currentRegrade = (attempt: FinishedAttempt, quiz: Quiz): QuizRegrade | undefined =>
  attempt.regrades?.find((regrade) => boundTo(regrade, quiz))

/** Die Bewertung, die zum Quiz gilt: bei der Abgabe, wenn der Schlüssel derselbe ist, sonst die Neubewertung. */
export function scoreFor(attempt: FinishedAttempt, quiz: Quiz): QuizScoreRecord | undefined {
  if (boundTo(attempt, quiz)) return attempt.score
  return currentRegrade(attempt, quiz)?.score
}

/** Ob sich ein Versuch gegen das Quiz neu bewerten lässt: andere Fassung oder anderer Schlüssel, noch keine dazu. */
export const regradable = (attempt: FinishedAttempt, quiz: Quiz): boolean =>
  !boundTo(attempt, quiz) && currentRegrade(attempt, quiz) === undefined

/** Der Versuch mit einer Neubewertung gegen Fassung und Schlüssel des Quiz, oder der Grund. */
export function regrade(quiz: Quiz, attempt: FinishedAttempt): FinishedAttempt | Refusal<'invalid_input' | 'conflict'> {
  if (!regradable(attempt, quiz)) return refuse('conflict', '/type')
  if ((attempt.regrades ?? []).length >= MAX_REGRADES) return breach('/type', 'too_many')
  const known = new Set(quiz.tasks.map((task) => task.id))
  const keyFingerprint = quizKeyFingerprint(quiz)
  const rebound = {
    attemptId: attempt.attemptId,
    quizVersion: quiz.version,
    keyFingerprint,
    order: attempt.order.filter((id) => known.has(id)),
    hints: attempt.hints,
    answers: attempt.answers
  }
  const score = scoreAttempt(quiz, rebound)
  if ('reason' in score) return score
  const record: QuizRegrade = { quizVersion: quiz.version, keyFingerprint, score: recordOf(score) }
  return { ...attempt, regrades: [...(attempt.regrades ?? []), record] }
}
