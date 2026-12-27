/**
 * Einen Quizversuch kontrolliert teilen (agent-driven-interactions/29; vertrag.md, Erweiterung; sicherheit.md, Quiz
 * und Berichte; fuehrung.md, Selbstbestimmung). Rein und ohne Wurf.
 *
 * - Geteilt wird nur ein abgegebener Versuch, nur nach ausdrücklicher Bestätigung im App-Rahmen, und nur als
 *   Ereignis `quiz_result`. Abgabe, Bestehen und Punktestand teilen nichts.
 * - Die Nutzlast baut der Hauptprozess aus dem gespeicherten Versuch (`quizResultPayload`); die Oberfläche zeigt
 *   genau sie als Vorschau und schickt sie zur Bestätigung zurück. Weicht sie ab, ist das `conflict`.
 * - `aggregate` trägt Kennung, Fassung, Versuch und Punkte (ganze Punkte, nicht Hundertstel), bei offener manueller
 *   Bewertung mit `provisional`; nie Lösungen, Einzelantworten, Hinweise oder Zeitverläufe.
 * - `selected` trägt nur die bestätigten Aufgaben mit der Antwort des Versuchs; keine Punkte, keine Lösung.
 * - Ein Versuch wird höchstens einmal geteilt (`sharedResultOf`): Dieselbe Nutzlast noch einmal, auch nach einem
 *   Neustart mit neuer `eventId`, ergibt kein zweites Ereignis; eine andere ist `conflict`.
 */
import * as v from 'valibot'
import type { EventOf, InteractionEvent } from './events'
import { localIdSchema } from './ids'
import type { FinishedAttempt } from './quiz-attempt'
import { quizValueSchema } from './quiz-run'
import { POINT_SCALE } from './quiz-scoring'
import { breach, refuse, type Refusal } from './reasons'

const QUIZ_SHARE_SCOPES = ['aggregate', 'selected'] as const
export type QuizShareScope = (typeof QUIZ_SHARE_SCOPES)[number]

/** Was der Nutzer teilen will: nur Punkte, oder ausdrücklich ausgewählte Aufgaben mit ihrer Antwort. */
export const quizShareChoiceSchema = v.variant('scope', [
  v.object({ scope: v.literal('aggregate') }),
  v.object({ scope: v.literal('selected'), taskIds: v.pipe(v.array(localIdSchema), v.maxLength(200)) })
])

export type QuizShareChoice = v.InferOutput<typeof quizShareChoiceSchema>
export type QuizResultPayload = EventOf<'quiz_result'>['payload']

type ShareRefusal = Refusal<'invalid_input' | 'conflict'>

type QuizValue = v.InferOutput<typeof quizValueSchema>

/**
 * Die gespeicherte Antwort einer Aufgabe in der Form eines Werts des Quiz (`quizValueSchema`: Text, Wahrheitswert,
 * Liste von IDs oder Zuordnung ID zu Text); `undefined`, wenn sie fehlt, leer ist oder keine solche Form hat.
 */
function sharedAnswerOf(attempt: FinishedAttempt, id: string): QuizValue | undefined {
  const raw = Object.hasOwn(attempt.answers, id) ? attempt.answers[id] : undefined
  const read = v.safeParse(quizValueSchema, raw)
  if (!read.success) return undefined
  const value = read.output
  if (value === '' || (Array.isArray(value) && value.length === 0)) return undefined
  if (typeof value === 'object' && !Array.isArray(value) && !Object.values(value).some((text) => text !== ''))
    return undefined
  return value
}

function aggregate(base: Omit<QuizResultPayload, 'scope'>, attempt: FinishedAttempt): QuizResultPayload | ShareRefusal {
  const { score } = attempt
  if (score.state === 'no_scorable_tasks') return refuse('conflict', '/scope')
  return {
    ...base,
    scope: 'aggregate',
    score: score.score / POINT_SCALE,
    possible: score.possible / POINT_SCALE,
    ...(score.state === 'provisional' && { provisional: true })
  }
}

function selected(
  base: Omit<QuizResultPayload, 'scope'>,
  attempt: FinishedAttempt,
  taskIds: readonly string[]
): QuizResultPayload | ShareRefusal {
  if (taskIds.length === 0) return breach('/taskIds', 'too_few')
  // Wählbar sind nur die Aufgaben, die der Versuch bewertet hat: die aktiven in seiner Folge.
  const scored = attempt.score.state === 'no_scorable_tasks' ? [] : attempt.score.tasks.map((task) => task.taskId)
  for (const [index, id] of taskIds.entries()) {
    if (taskIds.indexOf(id) !== index) return breach(`/taskIds/${index}`, 'unique_ids')
    if (!scored.includes(id)) return breach(`/taskIds/${index}`, 'known_option')
    if (sharedAnswerOf(attempt, id) === undefined) return breach(`/taskIds/${index}`, 'required')
  }
  return {
    ...base,
    scope: 'selected',
    answers: taskIds.map((id) => ({ itemId: id, answer: sharedAnswerOf(attempt, id) }))
  }
}

/** Die Nutzlast von `quiz_result` zu einem abgegebenen Versuch und der Wahl des Nutzers, oder der Grund. */
export function quizResultPayload(
  quiz: { quizId: string },
  attempt: FinishedAttempt,
  choice: QuizShareChoice
): QuizResultPayload | ShareRefusal {
  const base = { quizId: quiz.quizId, quizVersion: attempt.quizVersion, attemptId: attempt.attemptId }
  return choice.scope === 'aggregate' ? aggregate(base, attempt) : selected(base, attempt, choice.taskIds)
}

/** Das Ereignis, mit dem ein Versuch schon geteilt wurde; `undefined`, solange er lokal ist. */
export const sharedResultOf = (
  events: readonly InteractionEvent[],
  attemptId: string
): EventOf<'quiz_result'> | undefined =>
  events.find(
    (event): event is EventOf<'quiz_result'> => event.kind === 'quiz_result' && event.payload.attemptId === attemptId
  )

/** Ein geteilter Versuch für die Oberfläche: Umfang und ob der Agent ihn schon bestätigt hat. */
export const quizSharedSchema = v.array(
  v.object({
    attemptId: localIdSchema,
    scope: v.picklist(QUIZ_SHARE_SCOPES),
    delivery: v.picklist(['stored', 'delivered'])
  })
)

export type QuizShared = v.InferOutput<typeof quizSharedSchema>

/** Die geteilten Versuche einer Interaktion aus ihren Ereignissen. */
export const quizSharedOf = (interaction: { events: readonly InteractionEvent[]; acknowledged: number }): QuizShared =>
  interaction.events.flatMap((event) =>
    event.kind === 'quiz_result'
      ? [
          {
            attemptId: event.payload.attemptId,
            scope: event.payload.scope,
            delivery: event.sequence <= interaction.acknowledged ? ('delivered' as const) : ('stored' as const)
          }
        ]
      : []
  )
