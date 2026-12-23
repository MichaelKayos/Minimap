/**
 * Widerspruch gegen Lösung oder Beleg einer Quizaufgabe (agent-driven-interactions/32; fuehrung.md,
 * Selbstbestimmung: „Widerspruch gegen Lösung oder Beleg“; leselast.md: „Widerspruch mit Quelle melden können“).
 * Rein und ohne Wurf.
 *
 * - Der Widerspruch ist ein ausdrücklicher Versand an die Session wie die Rückfrage im Grilling: das Ereignis
 *   `request` mit `action: quiz_objection`. Er verweist auf Quiz, Fassung der Frage, Aufgabe, Gegenstand (Lösung oder
 *   Beleg) und den Beleg, wie die Fassung ihn nennt, dazu den Text des Nutzers.
 * - Er trägt nie Antwort, Punkte oder Lösung des Versuchs: Ohne Teilen bleibt der Versuch lokal (29).
 * - Widersprechen lässt sich nur einer Aufgabe, deren Lösung der Rahmen schon zeigt (`revealed`); einem Beleg nur,
 *   wenn die Aufgabe einen nennt.
 * - Dieselbe `eventId` ergibt die gespeicherte Übermittlung (Doppelklick); die Frage bleibt offen.
 * - Korrigiert der Agent daraufhin, kommt eine neue Fassung; die Neubewertung dazu ist `quiz-regrade.ts`.
 */
import * as v from 'valibot'
import type { InteractionEvent } from './events'
import { filledText, localIdSchema, type InteractionEventId } from './ids'
import type { Interaction } from './interaction'
import type { QuizContent } from './quick/quiz-content'
import type { Quiz } from './quiz-model'
import { breach, refuse, type Refusal } from './reasons'

/** Die Aktion im Ereignis `request`. */
const QUIZ_OBJECTION = 'quiz_objection'

export const QUIZ_OBJECTION_TARGETS = ['solution', 'evidence'] as const
export type QuizObjectionTarget = (typeof QUIZ_OBJECTION_TARGETS)[number]

/** Der Text eines Widerspruchs. */
export const objectionTextSchema = filledText(2_000)

/** Ein Widerspruch im Rahmen, mit der Fassung, die der Nutzer gesehen hat. */
export interface FrameObjection {
  version: number
  eventId: InteractionEventId
  taskId: string
  about: QuizObjectionTarget
  comment: string
}

const dataSchema = v.object({
  quizId: localIdSchema,
  quizVersion: v.number(),
  taskId: localIdSchema,
  about: v.picklist(QUIZ_OBJECTION_TARGETS)
})

/**
 * Die Übermittlung `request` zu einem Widerspruch, oder der Grund: eine Aufgabe, deren Lösung noch nicht zu sehen
 * ist, ist `conflict`; ein Beleg, den die Aufgabe nicht nennt, `invalid_input` an `/about`.
 */
export function objectionSubmission(
  interaction: Interaction,
  read: { content: QuizContent; quiz: Quiz },
  revealed: (taskId: string) => boolean,
  { version, eventId, taskId, about, comment }: FrameObjection
): { submission: Record<string, unknown> } | Refusal<'invalid_input' | 'conflict'> {
  const known = interaction.events.find((event) => event.eventId === eventId)
  if (known)
    return { submission: { eventId: known.eventId, version: known.version, kind: known.kind, payload: known.payload } }
  const item = read.content.items.find((each) => each.id === taskId)
  if (!item) return breach('/taskId', 'known_option')
  if (!revealed(taskId)) return refuse('conflict', '/taskId')
  if (about === 'evidence' && item.evidence === undefined) return breach('/about', 'known_option')
  const data = {
    quizId: read.quiz.quizId,
    quizVersion: read.quiz.version,
    taskId,
    about,
    ...(item.evidence !== undefined && { evidence: item.evidence }),
    comment
  }
  return { submission: { eventId, version, kind: 'request', payload: { action: QUIZ_OBJECTION, data } } }
}

type ObjectionView = {
  taskId: string
  quizVersion: number
  about: QuizObjectionTarget
  delivery: 'stored' | 'delivered'
}

/** Die gesendeten Widersprüche einer Interaktion aus ihren Ereignissen, mit Zustellung. */
export function quizObjectionsOf(interaction: {
  events: readonly InteractionEvent[]
  acknowledged: number
}): ObjectionView[] {
  return interaction.events.flatMap((event) => {
    if (event.kind !== 'request' || event.payload.action !== QUIZ_OBJECTION) return []
    const data = v.safeParse(dataSchema, event.payload.data)
    if (!data.success) return []
    const { taskId, quizVersion, about } = data.output
    const delivery = event.sequence <= interaction.acknowledged ? ('delivered' as const) : ('stored' as const)
    return [{ taskId, quizVersion, about, delivery }]
  })
}
