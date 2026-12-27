/**
 * Gespeicherte Quizversuche in der Ansicht einer Interaktion (architektur.md, Speicher: „Quizversuche erhalten eine
 * eigene ID mit gebundener Fragenversion, Aufgabenfolge, Hinweisen, Bewertung“; agent-driven-interactions/27, 28).
 *
 * - `attempt` ist der laufende Versuch: Bindung an Fassung und Schlüssel (27), dazu ab 28 Modus, gezeigte Aufgabe,
 *   Markierungen, im Lernmodus geprüfte Aufgaben, ob die Übersicht offen ist, und welchen Versuch er wiederholt.
 *   Die Felder aus 28 sind optional, damit ein älterer Stand lesbar bleibt.
 * - `quiz.attempts` sind die abgegebenen Versuche mit ihrer Bewertung zum Zeitpunkt der Abgabe: Ein neuer Schlüssel
 *   ändert sie nie (fuehrung.md, Leitlinie 5). Eine Wiederholung ist ein eigener Versuch neben dem ersten.
 * - `quiz.shown` nennt den Versuch, dessen Auswertung offen ist; ohne steht der Start.
 * - Ab 32 tragen Versuche optional den Samen ihres Pools, Beginn und Verlängerungen einer Zeitgrenze und, abgegeben,
 *   Neubewertungen gegen spätere Fassungen. Alles optional ohne Vorgabe, damit ältere Stände gleich bleiben.
 */
import * as v from 'valibot'
import { counterSchema, localIdSchema } from './ids'
import { MAX_EXTENSIONS } from './quiz-time'

/** Höchstens so viele Einträge je Liste oder Zuordnung eines Versuchs. */
const MAX_ITEMS = 200
/** Höchstens so viele abgegebene Versuche je Quiz. */
export const MAX_ATTEMPTS = 50

const ids = v.pipe(v.array(localIdSchema), v.maxLength(MAX_ITEMS))
const answers = v.pipe(
  v.record(localIdSchema, v.unknown()),
  v.check((value) => Object.keys(value).length <= MAX_ITEMS)
)
const points = v.pipe(v.number(), v.safeInteger(), v.minValue(0))
const seed = v.pipe(v.string(), v.nonEmpty(), v.maxLength(64))
/** Höchstens so viele Neubewertungen je Versuch. */
export const MAX_REGRADES = 20

/** Lernen zeigt Hinweis, Lösung und Erklärung nach der Aktion; der Selbsttest erst nach der Abgabe. */
export const QUIZ_MODES = ['learn', 'test'] as const
export type QuizMode = (typeof QUIZ_MODES)[number]

/** Wie eine Aufgabe bewertet wurde (`quiz-scoring.ts`). */
export const QUIZ_TASK_STATUSES = ['correct', 'partial', 'wrong', 'empty', 'pending', 'graded'] as const
export type QuizTaskStatus = (typeof QUIZ_TASK_STATUSES)[number]

const bound = {
  attemptId: localIdSchema,
  quizVersion: counterSchema,
  keyFingerprint: v.pipe(v.string(), v.nonEmpty(), v.maxLength(64)),
  order: ids,
  hints: ids,
  answers
}

export const quizAttemptSchema = v.strictObject({
  ...bound,
  mode: v.optional(v.picklist(QUIZ_MODES)),
  /** Die gezeigte Aufgabe. */
  at: v.optional(localIdSchema),
  marks: v.optional(ids),
  /** Im Lernmodus geprüfte Aufgaben; ihre Antwort steht fest. */
  checked: v.optional(ids),
  /** Die Übersicht vor der Abgabe ist offen. */
  review: v.optional(v.boolean()),
  /** Der Versuch, dessen Fehler dieser wiederholt. */
  retryOf: v.optional(localIdSchema),
  /** Der Samen, aus dem Auswahl und Reihenfolge des Pools folgen (Ticket 32). */
  seed: v.optional(seed),
  /** Beginn eines Selbsttests mit Zeitgrenze in Millisekunden seit 1970 (Ticket 32). */
  startedAt: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0))),
  /** Wie oft der Nutzer die Zeitgrenze verlängert hat (Ticket 32). */
  extensions: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(0), v.maxValue(MAX_EXTENSIONS)))
})

const taskScoreSchema = v.strictObject({
  taskId: localIdSchema,
  status: v.picklist(QUIZ_TASK_STATUSES),
  score: points,
  possible: points
})

const tasksScore = v.pipe(v.array(taskScoreSchema), v.maxLength(MAX_ITEMS))

/** Die Bewertung bei der Abgabe, ohne die Bindung, die der Versuch selbst trägt; Punkte in Hundertsteln. */
const quizScoreSchema = v.variant('state', [
  v.strictObject({ state: v.literal('no_scorable_tasks') }),
  v.strictObject({ state: v.literal('provisional'), score: points, possible: points, pending: ids, tasks: tasksScore }),
  v.strictObject({
    state: v.literal('final'),
    score: points,
    possible: points,
    verdict: v.picklist(['passed', 'failed', 'no_threshold']),
    tasks: tasksScore
  })
])

export type QuizScoreRecord = v.InferOutput<typeof quizScoreSchema>

/**
 * Eine Neubewertung (Ticket 32): dieselben Antworten gegen eine spätere Fassung und ihren Schlüssel. Sie steht neben
 * der Bewertung bei der Abgabe, die unverändert bleibt; die Fassung nennt die Korrektur, die sie auslöste.
 */
const quizRegradeSchema = v.strictObject({
  quizVersion: counterSchema,
  keyFingerprint: bound.keyFingerprint,
  score: quizScoreSchema
})

export type QuizRegrade = v.InferOutput<typeof quizRegradeSchema>

const finishedAttemptSchema = v.strictObject({
  ...bound,
  mode: v.picklist(QUIZ_MODES),
  retryOf: v.optional(localIdSchema),
  seed: v.optional(seed),
  score: quizScoreSchema,
  regrades: v.optional(v.pipe(v.array(quizRegradeSchema), v.maxLength(MAX_REGRADES)))
})

export type FinishedAttempt = v.InferOutput<typeof finishedAttemptSchema>

export const quizHistorySchema = v.strictObject({
  attempts: v.pipe(v.array(finishedAttemptSchema), v.maxLength(MAX_ATTEMPTS)),
  shown: v.optional(localIdSchema)
})
