/**
 * Zeitgrenze eines Selbsttests (agent-driven-interactions/32; fuehrung.md, Quiz: „Zeitlimits sind optional und
 * zugänglich verlängerbar“). Rein und ohne Uhr: Die Zeit gibt der Hauptprozess herein.
 *
 * - Nur der Selbsttest hat eine Grenze; Lernen und Wiederholen im Lernmodus laufen ohne.
 * - Der Versuch hält den Beginn (`startedAt`) und die Zahl der Verlängerungen (`extensions`); die Frist folgt daraus.
 * - Verlängern ist eine eigene Aktion, vor und nach Ablauf, bis zu `MAX_EXTENSIONS` Mal um `extendMinutes` (ohne
 *   Angabe so lang wie die Grenze): zusammen das Zehnfache der Grenze und mehr (WCAG 2.2.1).
 * - Nach Ablauf nimmt der Versuch keine neue Antwort und keine Markierung mehr an. Er wird nicht von selbst
 *   abgegeben, verliert keine Antwort und teilt nichts; abgeben lässt er sich auch mit fehlenden Antworten.
 */
import * as v from 'valibot'

const minutes = v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(240))

/** Die Grenze im Inhalt: Minuten je Versuch und um wie viel eine Verlängerung sie hebt. */
export const quizTimeLimitSchema = v.strictObject({ minutes, extendMinutes: v.optional(minutes) })
export type QuizTimeLimit = v.InferOutput<typeof quizTimeLimitSchema>

/** Höchstens so viele Verlängerungen je Versuch. */
export const MAX_EXTENSIONS = 10

const MINUTE = 60_000

interface Timed {
  mode?: 'learn' | 'test' | undefined
  startedAt?: number | undefined
  extensions?: number | undefined
}

/** Ob ein Versuch in diesem Modus eine Grenze bekommt. */
export const timedMode = (limit: QuizTimeLimit | undefined, mode: 'learn' | 'test'): boolean =>
  limit !== undefined && mode === 'test'

/** Die Frist eines Versuchs in Millisekunden seit 1970; ohne Grenze oder Beginn keine. */
function deadlineOf(limit: QuizTimeLimit | undefined, attempt: Timed): number | undefined {
  if (!limit || attempt.startedAt === undefined || attempt.mode === 'learn') return undefined
  const extended = (attempt.extensions ?? 0) * (limit.extendMinutes ?? limit.minutes)
  return attempt.startedAt + (limit.minutes + extended) * MINUTE
}

/** Ob die Frist eines Versuchs zu `now` vorbei ist; ohne Frist oder ohne Uhr nie. */
export function timeIsUp(limit: QuizTimeLimit | undefined, attempt: Timed, now: number | undefined): boolean {
  const deadline = deadlineOf(limit, attempt)
  return deadline !== undefined && now !== undefined && now >= deadline
}

/** Der Stand der Zeit für die Ansicht: Frist, Verlängerungen, ob noch eine geht und ob die Zeit um ist. */
export function timeView(limit: QuizTimeLimit | undefined, attempt: Timed, now: number | undefined) {
  const deadline = deadlineOf(limit, attempt)
  if (deadline === undefined) return undefined
  const extensions = attempt.extensions ?? 0
  return {
    deadline,
    extensions,
    extendMinutes: limit?.extendMinutes ?? limit?.minutes ?? 0,
    canExtend: extensions < MAX_EXTENSIONS,
    expired: timeIsUp(limit, attempt, now)
  }
}

export const quizTimeViewSchema = v.object({
  deadline: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  extensions: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  extendMinutes: v.pipe(v.number(), v.safeInteger(), v.minValue(0)),
  canExtend: v.boolean(),
  expired: v.boolean()
})
