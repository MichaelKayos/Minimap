/**
 * Fragemodell für Fragepfade (fuehrung.md, Grilling; Q20, E1). Jede Frage hat
 * eine stabile ID, ihre Optionen ebenso; eine Bedingung `when` nennt die ID
 * einer anderen Frage und die ID der Option, die dort gewählt sein muss
 * (`grilling.steps[].when` im Kurzformat). Texte der Fragen bleiben außen vor:
 * Für den Pfad zählen nur IDs, Pflicht und Empfehlung.
 *
 * Ob ein Ziel fehlt oder Bedingungen einen Kreis bilden, prüft das Schema
 * nicht; das meldet `resolveActive` als geschlossenen Grund je Frage.
 */
import * as v from 'valibot'
import { localIdSchema } from './ids'
import { invalidInput, type Refusal } from './reasons'

/** Höchstens so viele Fragen je Modell und Optionen je Frage. */
const MAX_QUESTIONS = 200
const MAX_OPTIONS = 50

const unique = (ids: readonly string[]): boolean => new Set(ids).size === ids.length

const questionSchema = v.pipe(
  v.object({
    id: localIdSchema,
    options: v.pipe(
      v.array(v.object({ id: localIdSchema })),
      v.minLength(1),
      v.maxLength(MAX_OPTIONS),
      v.check((options) => unique(options.map((option) => option.id)))
    ),
    required: v.optional(v.boolean(), true),
    recommendation: v.optional(localIdSchema),
    when: v.optional(v.strictObject({ step: localIdSchema, equals: localIdSchema }))
  }),
  v.check(
    ({ options, recommendation }) =>
      recommendation === undefined || options.some((option) => option.id === recommendation)
  )
)

const modelSchema = v.object({
  questions: v.pipe(
    v.array(questionSchema),
    v.maxLength(MAX_QUESTIONS),
    v.check((questions) => unique(questions.map((question) => question.id)))
  )
})

export type QuestionModel = v.InferOutput<typeof modelSchema>
export type Question = QuestionModel['questions'][number]

/** Ein Modell aus fremden Daten, etwa den Schritten eines Grillings; fremde Felder fallen weg. */
export function readQuestionModel(raw: unknown): { model: QuestionModel } | Refusal<'invalid_input'> {
  const read = v.safeParse(modelSchema, raw)
  return read.success ? { model: read.output } : invalidInput(read.issues)
}

type PathProblemReason =
  /** Die Bedingung nennt eine Frage, die das Modell nicht hat. */
  | 'missing_question'
  /** Die genannte Frage hat die verlangte Option nicht. */
  | 'missing_option'
  /** Die Bedingungen bilden einen Kreis, auch über die Frage selbst. */
  | 'cycle'

type PathProblem = { questionId: string; reason: PathProblemReason }

/** Die aktiven Fragen in Modellreihenfolge und die Fehler im Pfad; eine leere Menge ist gültig. */
export interface ActiveSet {
  active: string[]
  problems: PathProblem[]
}

/** Die Option, die zu einer Frage gerade gewählt ist; Freitext ist keine Auswahl. */
type SelectionOf = (questionId: string) => string | undefined

interface Walk {
  byId: ReadonlyMap<string, Question>
  selectionOf: SelectionOf
  done: Map<string, boolean>
  visiting: Set<string>
  problems: PathProblem[]
}

type Condition = NonNullable<Question['when']>

/** Die Zielfrage einer Bedingung oder der Grund, warum sie nicht auswertbar ist. */
function targetOf(walk: Walk, when: Condition): Question | PathProblem['reason'] {
  const target = walk.byId.get(when.step)
  if (!target) return 'missing_question'
  if (!target.options.some((option) => option.id === when.equals)) return 'missing_option'
  return walk.visiting.has(target.id) ? 'cycle' : target
}

function conditionHolds(walk: Walk, question: Question): boolean {
  const when = question.when
  if (!when) return true
  const target = targetOf(walk, when)
  if (typeof target === 'string') {
    walk.problems.push({ questionId: question.id, reason: target })
    return false
  }
  return isActive(walk, target) && walk.selectionOf(when.step) === when.equals
}

/** Aktiv ist eine Frage ohne Bedingung oder deren Ziel aktiv ist und die verlangte Option trägt. */
function isActive(walk: Walk, question: Question): boolean {
  const known = walk.done.get(question.id)
  if (known !== undefined) return known
  walk.visiting.add(question.id)
  const active = conditionHolds(walk, question)
  walk.visiting.delete(question.id)
  walk.done.set(question.id, active)
  return active
}

/** Wertet die Bedingungen über alle Ebenen aus; nie ein Wurf, Fehler stehen in `problems`. */
export function resolveActive(model: QuestionModel, selectionOf: SelectionOf): ActiveSet {
  const walk: Walk = {
    byId: new Map(model.questions.map((question) => [question.id, question])),
    selectionOf,
    done: new Map(),
    visiting: new Set(),
    problems: []
  }
  const active = model.questions.filter((question) => isActive(walk, question)).map((question) => question.id)
  const order = new Map(model.questions.map((question, index) => [question.id, index]))
  const problems = walk.problems.toSorted((a, b) => (order.get(a.questionId) ?? 0) - (order.get(b.questionId) ?? 0))
  return { active, problems }
}

/** Die Vorfahren einer Frage über ihre Bedingungen mit der Option, die jeweils verlangt ist. */
export function prerequisitesOf(model: QuestionModel, questionId: string): Record<string, string> {
  const byId = new Map(model.questions.map((question) => [question.id, question]))
  const found: Record<string, string> = {}
  let when = byId.get(questionId)?.when
  while (when && !Object.hasOwn(found, when.step) && when.step !== questionId) {
    found[when.step] = when.equals
    when = byId.get(when.step)?.when
  }
  return found
}
