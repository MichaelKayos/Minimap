/**
 * Bewertung eines Quizversuchs (fuehrung.md, Bewertung; E2). Rein und ohne
 * Wurf; Punkte sind ganze Hundertstel (`POINT_SCALE`), Gleitkomma entsteht nie.
 *
 * - Es zählen nur aktive Aufgaben: in der Folge des Versuchs (`order`) und nach
 *   den Bedingungen des Pfads (26) aktiv. Inaktive Antworten wirken nicht.
 * - Je Aufgabe in dieser Reihenfolge: Bruch aus der Antwort, auf ganze
 *   Hundertstel gerundet (Teilpunkte nach ihrer Rundung, sonst exakt),
 *   begrenzt (Teilpunkte nach ihren Grenzen), dann der Abzug für einen
 *   genutzten Hinweis, nie unter 0. Eine leere Antwort zählt 0 ohne Abzug,
 *   bleibt aber im Nenner.
 * - Ohne aktive Aufgabe gibt es kein Ergebnis („keine bewertbaren Aufgaben“),
 *   bei offener manueller Bewertung nur ein vorläufiges; beide ohne Bestehen.
 * - Ein Versuch bleibt an seine Fassung und den Fingerabdruck ihres Schlüssels
 *   gebunden (fuehrung.md, Leitlinie 5): Eine andere Fassung oder ein anderer
 *   Schlüssel unter derselben Fassung bewertet ihn nicht (`conflict`), ein
 *   neuer Schlüssel ändert abgeschlossene Versuche nie.
 */
import * as v from 'valibot'
import { jsonFingerprint } from './canonical-json'
import type { CheckpointView } from './checkpoint'
import { isRecord } from '../util/as-object'
import { localIdSchema } from './ids'
import type { QuizTaskStatus } from './quiz-attempt'
import { judge, type Judgement } from './quiz-answers'
import { pathModelOf, type Quiz, type QuizTask } from './quiz-model'
import { resolveActive } from './question-model'
import { invalidInput, refuse, type Refusal } from './reasons'

/** Hundertstel je Punkt: `score` 250 heißt 2,5 Punkte. */
export const POINT_SCALE = 100

type QuizAttempt = NonNullable<CheckpointView['attempt']>

type TaskStatus = QuizTaskStatus

interface TaskResult {
  taskId: string
  status: TaskStatus
  score: number
  possible: number
}

interface Bound {
  quizId: string
  quizVersion: number
  attemptId: string
}

interface Totals {
  score: number
  possible: number
  tasks: TaskResult[]
}

/** Das Ergebnis; nur `final` trägt eine Aussage zum Bestehen. */
export type QuizScore =
  | (Bound & { state: 'no_scorable_tasks' })
  | (Bound & Totals & { state: 'provisional'; pending: string[] })
  | (Bound & Totals & { state: 'final'; verdict: 'passed' | 'failed' | 'no_threshold' })

const own = (answers: QuizAttempt['answers'], id: string): unknown =>
  Object.hasOwn(answers, id) ? answers[id] : undefined

/** Die Auswahl einer Antwort für Bedingungen; jede andere Form ist keine Auswahl. */
function selectedOption(task: QuizTask, answer: unknown): string | undefined {
  if (task.kind === 'single') return typeof answer === 'string' ? answer : undefined
  if (task.kind === 'true_false') return typeof answer === 'boolean' ? String(answer) : undefined
  return undefined
}

/** Die gewählte Option einer gezogenen Aufgabe: Einzelwahl als ID, Wahr/Falsch als `true`/`false`. */
function selectionOf(quiz: Quiz, attempt: QuizAttempt): (id: string) => string | undefined {
  const drawn = new Set(attempt.order)
  const byId = new Map(quiz.tasks.map((task) => [task.id, task]))
  return (id) => {
    const task = byId.get(id)
    return task && drawn.has(id) ? selectedOption(task, own(attempt.answers, id)) : undefined
  }
}

/** Die aktiven Aufgaben eines Versuchs in seiner Reihenfolge; unbekannte und doppelte IDs fallen weg. */
export function activeTasks(quiz: Quiz, attempt: QuizAttempt): string[] {
  const active = new Set(resolveActive(pathModelOf(quiz), selectionOf(quiz, attempt)).active)
  return [...new Set(attempt.order)].filter((id) => active.has(id))
}

/** `num / den` auf eine ganze Zahl gerundet, ganzzahlig gerechnet; `den` ist positiv. */
function roundDiv(num: number, den: number, rounding: 'down' | 'half_up' | 'up'): number {
  const rest = ((num % den) + den) % den
  const floor = (num - rest) / den
  if (rest === 0) return floor
  if (rounding === 'up') return floor + 1
  return rounding === 'half_up' && 2 * rest >= den ? floor + 1 : floor
}

const EXACT = { rounding: 'down', minPercent: 0, maxPercent: 100 } as const

/** Teilpunkte gelten für jede Art, die sie trägt (Mehrfachwahl, ab 39 auch Zuordnung, Reihenfolge, Lücken, Markierung). */
const ruleOf = (task: QuizTask) => ('partial' in task && task.partial) || EXACT

const statusOf = (num: number, den: number): TaskStatus => {
  if (num >= den) return 'correct'
  return num <= 0 ? 'wrong' : 'partial'
}

/** Hundertstel aus einem Bruch: gerundet, begrenzt, um den Hinweis gekürzt, nie unter 0. */
function pointsOf(task: QuizTask, num: number, den: number, hinted: boolean): number {
  const rule = ruleOf(task)
  const raw = roundDiv(num * task.points * POINT_SCALE, den, rule.rounding)
  const bounded = Math.min(Math.max(raw, rule.minPercent * task.points), rule.maxPercent * task.points)
  const penalty = hinted ? task.hintPenaltyPercent * task.points : 0
  return Math.max(bounded - penalty, 0)
}

type Grades = Record<string, number>

function resultOf(task: QuizTask, judgement: Judgement, grade: number | undefined, hinted: boolean): TaskResult {
  const possible = task.points * POINT_SCALE
  const result = { taskId: task.id, possible }
  if (judgement.kind === 'empty') return { ...result, status: 'empty', score: 0 }
  if (judgement.kind === 'pending') {
    return grade === undefined
      ? { ...result, status: 'pending', score: 0 }
      : { ...result, status: 'graded', score: pointsOf(task, grade, possible, hinted) }
  }
  const { num, den } = judgement
  return { ...result, status: statusOf(num, den), score: pointsOf(task, num, den, hinted) }
}

const gradesSchema = v.record(localIdSchema, v.pipe(v.number(), v.safeInteger(), v.minValue(0)))

/** Die manuellen Bewertungen in Hundertstel je Aufgabe; über der Punktzahl einer Aufgabe ist ungültig. */
function readGrades(quiz: Quiz, raw: unknown): { grades: Grades } | Refusal<'invalid_input'> {
  const given = raw ?? {}
  if (!isRecord(given)) return refuse('invalid_input', '')
  const read = v.safeParse(gradesSchema, given)
  if (!read.success) return invalidInput(read.issues)
  const over = quiz.tasks.find((task) => (read.output[task.id] ?? 0) > task.points * POINT_SCALE)
  return over ? refuse('invalid_input', `/${over.id}`) : { grades: read.output }
}

function verdictOf(quiz: Quiz, score: number, possible: number) {
  if (quiz.passPercent === undefined) return 'no_threshold'
  return score * 100 >= quiz.passPercent * possible ? 'passed' : 'failed'
}

function totalsOf(quiz: Quiz, attempt: QuizAttempt, grades: Grades): Totals {
  const byId = new Map(quiz.tasks.map((task) => [task.id, task]))
  const hints = new Set(attempt.hints)
  const tasks = activeTasks(quiz, attempt).flatMap((id) => {
    const task = byId.get(id)
    if (!task) return []
    const grade = task.kind === 'free_text' && Object.hasOwn(grades, id) ? grades[id] : undefined
    return [resultOf(task, judge(task, own(attempt.answers, id)), grade, hints.has(id))]
  })
  const sum = (key: 'score' | 'possible') => tasks.reduce((total, task) => total + task[key], 0)
  return { score: sum('score'), possible: sum('possible'), tasks }
}

/** Der Fingerabdruck des Schlüssels: Aufgaben mit Lösungen und Punkten und die Schwelle, ohne ID und Fassung. */
export function quizKeyFingerprint(quiz: Quiz): string {
  const { quizId: _id, version: _version, ...key } = quiz
  return jsonFingerprint(key)
}

/**
 * Bewertet einen Versuch gegen die Fassung und den Schlüssel, an die er gebunden ist. `grades`
 * sind die manuellen Bewertungen in Hundertstel je Aufgabe (fremde Daten).
 */
export function scoreAttempt(
  quiz: Quiz,
  attempt: QuizAttempt,
  grades?: unknown
): QuizScore | Refusal<'conflict' | 'invalid_input'> {
  if (attempt.quizVersion !== quiz.version) return refuse('conflict', '/quizVersion')
  if (attempt.keyFingerprint !== quizKeyFingerprint(quiz)) return refuse('conflict', '/keyFingerprint')
  const read = readGrades(quiz, grades)
  if ('reason' in read) return read
  const bound: Bound = { quizId: quiz.quizId, quizVersion: quiz.version, attemptId: attempt.attemptId }
  const totals = totalsOf(quiz, attempt, read.grades)
  if (totals.possible === 0) return { ...bound, state: 'no_scorable_tasks' }
  const pending = totals.tasks.filter((task) => task.status === 'pending').map((task) => task.taskId)
  if (pending.length > 0) return { ...bound, state: 'provisional', ...totals, pending }
  return { ...bound, state: 'final', ...totals, verdict: verdictOf(quiz, totals.score, totals.possible) }
}
