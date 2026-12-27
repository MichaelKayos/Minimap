/**
 * Der Ablauf eines Quiz im App-Rahmen (agent-driven-interactions/28; fuehrung.md, Quiz): Lernmodus und Selbsttest
 * als reine Schritte über dem gespeicherten Versuch (`quiz-attempt.ts`). Rein und ohne Wurf; bewertet wird nur
 * über `scoreAttempt` (27), gezählt und navigiert nur über die aktiven Aufgaben (`activeTasks`).
 *
 * - Lernen: Hinweis auf Wunsch, „Prüfen“ legt die Antwort fest und gibt Lösung, Erklärung und Beleg frei; abgeben
 *   lässt sich erst, wenn jede aktive Aufgabe geprüft ist.
 * - Selbsttest: Antworten bleiben änderbar und lassen sich markieren; die Übersicht zeigt fehlende Antworten.
 *   Abgeben verlangt eine Antwort je aktiver Aufgabe; Lösungen gibt erst die Abgabe frei.
 * - Eine fehlende Antwort ist `invalid_input` mit der Regel `required` an `/tasks/<Aufgabe>`: Der Fehler gehört
 *   zur Aufgabe, nicht zum Quiz.
 * - „Fehler wiederholen“ startet einen neuen Versuch über die nicht richtig gelösten Aufgaben der offenen
 *   Auswertung (falsch, teilweise, leer). Er hat seinen eigenen Nenner; der wiederholte Versuch bleibt, wie er war.
 * - Ein laufender Versuch gilt nur für die Fassung und den Schlüssel, an die er gebunden ist; nach einer neuen
 *   Fassung des Inhalts steht wieder der Start, abgegebene Versuche bleiben.
 * - Ab 32: Ein neuer Versuch zieht seine Aufgaben mit einem Samen aus dem Pool (`QuizRunContext.startOrder`), ein
 *   Selbsttest mit Zeitgrenze hält Beginn und Verlängerungen (`quiz-time.ts`), und „Neu bewerten“ legt neben die
 *   gezeigte Auswertung eine Neubewertung gegen die aktuelle Fassung (`quiz-regrade.ts`).
 */
import * as v from 'valibot'
import type { CheckpointView } from './checkpoint'
import { localIdSchema } from './ids'
import { judge } from './quiz-answers'
import { MAX_ATTEMPTS, QUIZ_MODES, type FinishedAttempt, type QuizMode, type QuizScoreRecord } from './quiz-attempt'
import type { Quiz, QuizTask } from './quiz-model'
import { recordOf, regrade, scoreFor } from './quiz-regrade'
import { activeTasks, quizKeyFingerprint, scoreAttempt } from './quiz-scoring'
import { timedMode, timeIsUp, MAX_EXTENSIONS, type QuizTimeLimit } from './quiz-time'
import { breach, refuse, type Refusal } from './reasons'
import { isRecord } from '../util/as-object'

/** Der Teil der Ansicht, den ein Quiz führt. */
export type QuizRunState = Pick<CheckpointView, 'attempt' | 'quiz'>
type RunAttempt = NonNullable<CheckpointView['attempt']>

const taskId = localIdSchema

/**
 * Ein Antwortwert: Text, Wahrheitswert, IDs (Mehrfachwahl, Reihenfolge, Bildmarkierung) oder je Vorgabe bzw. Lücke
 * ein Text (Zuordnung, Lückentext; Ticket 39). Dieselbe Form gilt für Antworten und Lösungen in der Ansicht.
 */
export const quizValueSchema = v.union([
  v.pipe(v.string(), v.maxLength(2_000)),
  v.boolean(),
  v.pipe(v.array(localIdSchema), v.maxLength(50)),
  v.pipe(
    v.record(localIdSchema, v.pipe(v.string(), v.maxLength(2_000))),
    v.check((entries) => Object.keys(entries).length <= 50)
  )
])
const answerValue = quizValueSchema

/** Eine Aktion des Nutzers im Quiz; die Oberfläche schickt sie, der Hauptprozess wendet sie an. */
export const quizActionSchema = v.variant('type', [
  v.object({ type: v.literal('start'), mode: v.picklist(QUIZ_MODES) }),
  v.object({ type: v.literal('retry') }),
  v.object({ type: v.literal('restart') }),
  /** `null`, leerer Text, leere Auswahl oder eine Zuordnung ohne gefüllten Eintrag nehmen die Antwort zurück. */
  v.object({ type: v.literal('answer'), taskId, value: v.nullable(answerValue) }),
  v.object({ type: v.literal('hint'), taskId }),
  v.object({ type: v.literal('check'), taskId }),
  v.object({ type: v.literal('mark'), taskId }),
  v.object({ type: v.literal('go'), taskId }),
  v.object({ type: v.literal('review') }),
  v.object({ type: v.literal('submit') }),
  /** Die Zeitgrenze des laufenden Selbsttests verlängern (Ticket 32). */
  v.object({ type: v.literal('extend') }),
  /** Die gezeigte Auswertung gegen die aktuelle Fassung neu bewerten (Ticket 32). */
  v.object({ type: v.literal('regrade') })
])

export type QuizAction = v.InferOutput<typeof quizActionSchema>
type TaskAction = Extract<QuizAction, { taskId: string }>

type RunRefusal = Refusal<'invalid_input' | 'conflict' | 'expired'>

/**
 * Was ein Schritt außer dem Modell braucht (Ticket 32), vom Hauptprozess hereingegeben: die Uhr, den Samen eines
 * neuen Versuchs, seine Aufgabenfolge zum Samen (Pool) und die Zeitgrenze des Inhalts. Ohne gilt alles wie in 28.
 */
export interface QuizRunContext {
  now?: number
  seed?: string
  startOrder?: (seed: string) => string[]
  timeLimit?: QuizTimeLimit
}

/** Der laufende Versuch, wenn er zu Fassung und Schlüssel des Quiz gehört. */
export function currentAttempt(quiz: Quiz, state: QuizRunState): RunAttempt | undefined {
  const attempt = state.attempt
  if (!attempt || attempt.quizVersion !== quiz.version) return undefined
  return attempt.keyFingerprint === quizKeyFingerprint(quiz) ? attempt : undefined
}

/** Die abgegebenen Versuche, der älteste zuerst. */
export const historyOf = (state: QuizRunState): FinishedAttempt[] => state.quiz?.attempts ?? []

/** Die offene Auswertung. */
export const shownAttempt = (state: QuizRunState): FinishedAttempt | undefined =>
  historyOf(state).find((attempt) => attempt.attemptId === state.quiz?.shown)

/** Die nächste freie Versuchs-ID: `try-<n>` über der höchsten vergebenen Nummer. */
function nextAttemptId(state: QuizRunState): string {
  const numbers = [...historyOf(state), ...(state.attempt ? [state.attempt] : [])].map((attempt) =>
    Number(/^try-(\d+)$/.exec(attempt.attemptId)?.[1] ?? 0)
  )
  return `try-${Math.max(0, ...numbers) + 1}`
}

/** Ob eine Antwort leer ist; jede falsche Form zählt als leer (27). */
export const isEmptyAnswer = (task: QuizTask, answer: unknown): boolean => judge(task, answer).kind === 'empty'

/** Die Antwort zu einer Aufgabe, nur aus eigenen Feldern. */
export const attemptAnswer = (answers: Readonly<Record<string, unknown>>, id: string): unknown =>
  Object.hasOwn(answers, id) ? answers[id] : undefined

function begin(
  quiz: Quiz,
  state: QuizRunState,
  fields: { mode: NonNullable<RunAttempt['mode']>; order: (attemptId: string) => string[]; retryOf?: string },
  context: QuizRunContext
): QuizRunState | RunRefusal {
  if (currentAttempt(quiz, state)) return refuse('conflict', '/type')
  if (historyOf(state).length >= MAX_ATTEMPTS) return breach('/type', 'too_many')
  const attemptId = nextAttemptId(state)
  const timed = timedMode(context.timeLimit, fields.mode) && context.now !== undefined
  const attempt: RunAttempt = {
    attemptId,
    quizVersion: quiz.version,
    keyFingerprint: quizKeyFingerprint(quiz),
    order: fields.order(attemptId),
    hints: [],
    answers: {},
    mode: fields.mode,
    marks: [],
    checked: [],
    review: false,
    ...(fields.retryOf !== undefined && { retryOf: fields.retryOf }),
    ...(timed && { startedAt: context.now, extensions: 0 })
  }
  const first = activeTasks(quiz, attempt)[0]
  return { attempt: first ? { ...attempt, at: first } : attempt, quiz: { attempts: historyOf(state) } }
}

/** Nicht richtig gelöst: falsch, teilweise oder leer; offene manuelle Bewertung ist kein Fehler. */
const FAILED: ReadonlySet<string> = new Set(['wrong', 'partial', 'empty'])

/** Die nicht gelösten Aufgaben einer Bewertung. */
export const failedOf = (score: QuizScoreRecord | undefined): string[] =>
  !score || score.state === 'no_scorable_tasks'
    ? []
    : score.tasks.filter((task) => FAILED.has(task.status)).map((task) => task.taskId)

/** Die Wiederholung übt die Fehler der Bewertung, die zum Quiz gilt: bei der Abgabe oder neu bewertet (32). */
function retry(quiz: Quiz, state: QuizRunState, context: QuizRunContext): QuizRunState | RunRefusal {
  const shown = shownAttempt(state)
  const order = shown ? failedOf(scoreFor(shown, quiz)) : []
  if (!shown || order.length === 0) return refuse('conflict', '/type')
  return begin(quiz, state, { mode: shown.mode, order: () => order, retryOf: shown.attemptId }, context)
}

/** Die gezeigte Auswertung mit einer Neubewertung gegen die aktuelle Fassung (32). */
function regradeShown(quiz: Quiz, state: QuizRunState): QuizRunState | RunRefusal {
  const shown = shownAttempt(state)
  if (!shown) return refuse('conflict', '/type')
  const next = regrade(quiz, shown)
  if ('reason' in next) return next
  const attempts = historyOf(state).map((each) => (each.attemptId === shown.attemptId ? next : each))
  return { ...state, quiz: { ...state.quiz, attempts } }
}

/** Die erste aktive Aufgabe, die `done` nicht erfüllt, als Pflichtfehler an ihr. */
function missing(active: readonly string[], done: (id: string) => boolean): RunRefusal | undefined {
  const open = active.find((id) => !done(id))
  return open === undefined ? undefined : breach(`/tasks/${open}`, 'required')
}

function submit(
  quiz: Quiz,
  state: QuizRunState,
  attempt: RunAttempt,
  context: QuizRunContext
): QuizRunState | RunRefusal {
  const byId = new Map(quiz.tasks.map((task) => [task.id, task]))
  const active = activeTasks(quiz, attempt)
  const checked = new Set(attempt.checked)
  const answered = (id: string) => {
    const task = byId.get(id)
    return task !== undefined && !isEmptyAnswer(task, attemptAnswer(attempt.answers, id))
  }
  // Nach Ablauf der Zeit lässt sich der Selbsttest auch mit fehlenden Antworten abgeben (32).
  const late = timeIsUp(context.timeLimit, attempt, context.now)
  const gap = late ? undefined : missing(active, attempt.mode === 'learn' ? (id) => checked.has(id) : answered)
  if (gap) return gap
  const score = scoreAttempt(quiz, attempt)
  if ('reason' in score) return score
  const { attemptId, quizVersion, keyFingerprint, order, hints, answers, retryOf, seed } = attempt
  const finished: FinishedAttempt = {
    attemptId,
    quizVersion,
    keyFingerprint,
    order,
    hints,
    answers,
    mode: attempt.mode ?? 'test',
    ...(retryOf !== undefined && { retryOf }),
    ...(seed !== undefined && { seed }),
    score: recordOf(score)
  }
  return { quiz: { attempts: [...historyOf(state), finished], shown: attemptId } }
}

type QuizValue = v.InferOutput<typeof quizValueSchema>

/** Ob ein Wert zur Art der Aufgabe passt: Option, Optionen, Folge, Zuordnung, Lücken, Wahrheitswert oder Text. */
function fits(task: QuizTask, value: QuizValue): boolean {
  switch (task.kind) {
    case 'true_false':
      return typeof value === 'boolean'
    case 'single':
      return typeof value === 'string' && task.options.some((option) => option.id === value)
    case 'multiple':
      return knownIds(value, task.options)
    case 'hotspot':
      return knownIds(value, task.regions)
    case 'ordering':
      return knownIds(value, task.items) && Array.isArray(value) && value.length === task.items.length
    case 'matching':
      return (
        isRecord(value) &&
        Object.entries(value).every(
          ([id, target]) => task.prompts.some((prompt) => prompt.id === id) && task.options.some((o) => o.id === target)
        )
      )
    case 'cloze':
      return isRecord(value) && Object.keys(value).every((id) => task.gaps.some((gap) => gap.id === id))
    case 'short_text':
    case 'number':
    case 'free_text':
      return typeof value === 'string'
  }
}

/** Eine Liste verschiedener IDs aus `known`. */
const knownIds = (value: QuizValue, known: readonly { id: string }[]): boolean =>
  Array.isArray(value) && new Set(value).size === value.length && value.every((id) => known.some((k) => k.id === id))

/** Der Wert ohne leere Einträge (Zuordnung, Lücken); `undefined`, wenn nichts bleibt. */
function withoutBlanks(value: QuizValue | null): QuizValue | undefined {
  if (value === null || value === '' || (Array.isArray(value) && value.length === 0)) return undefined
  if (!isRecord(value)) return value
  const filled = Object.entries(value).filter(([, text]) => typeof text === 'string' && /\S/u.test(text))
  return filled.length ? Object.fromEntries(filled) : undefined
}

/** Eine Antwort setzen oder zurücknehmen; eine geprüfte Antwort steht fest. */
function answer(task: QuizTask, attempt: RunAttempt, value: TaskAction & { type: 'answer' }): RunAttempt | RunRefusal {
  if (attempt.checked?.includes(task.id)) return refuse('conflict', '/taskId')
  const { [task.id]: _old, ...rest } = attempt.answers
  const given = withoutBlanks(value.value)
  if (given === undefined) return { ...attempt, answers: rest }
  if (!fits(task, given)) return breach('/value', 'known_option')
  return { ...attempt, answers: { ...rest, [task.id]: given } }
}

const withId = (ids: readonly string[] | undefined, id: string): string[] =>
  ids?.includes(id) ? [...ids] : [...(ids ?? []), id]

/** Eine Aktion an einer aktiven Aufgabe des laufenden Versuchs. */
function onTask(
  quiz: Quiz,
  attempt: RunAttempt,
  action: TaskAction,
  hinted: (id: string) => boolean,
  context: QuizRunContext
): RunAttempt | RunRefusal {
  const task = quiz.tasks.find((each) => each.id === action.taskId)
  if (!task || !activeTasks(quiz, attempt).includes(task.id)) return breach('/taskId', 'known_option')
  const learn = attempt.mode === 'learn'
  // Nach Ablauf der Zeit bleiben Antworten und Markierungen, wie sie sind; Ansehen geht weiter (32).
  if ((action.type === 'answer' || action.type === 'mark') && timeIsUp(context.timeLimit, attempt, context.now))
    return refuse('expired', '/type')
  switch (action.type) {
    case 'answer':
      return answer(task, attempt, action)
    case 'go':
      return { ...attempt, at: task.id, review: false }
    case 'hint':
      if (!learn || !hinted(task.id)) return refuse('conflict', '/type')
      return { ...attempt, hints: withId(attempt.hints, task.id) }
    case 'check':
      return learn ? checkTask(task, attempt) : refuse('conflict', '/type')
    case 'mark':
      return learn ? refuse('conflict', '/type') : toggleMark(task, attempt)
  }
}

/** Prüfen im Lernmodus: nur mit Antwort. */
function checkTask(task: QuizTask, attempt: RunAttempt): RunAttempt | RunRefusal {
  if (isEmptyAnswer(task, attemptAnswer(attempt.answers, task.id))) return breach(`/tasks/${task.id}`, 'required')
  return { ...attempt, checked: withId(attempt.checked, task.id) }
}

/** Markieren im Prüfmodus setzt die Markierung oder nimmt sie zurück. */
function toggleMark(task: QuizTask, attempt: RunAttempt): RunAttempt {
  const marks = attempt.marks ?? []
  return { ...attempt, marks: marks.includes(task.id) ? marks.filter((id) => id !== task.id) : [...marks, task.id] }
}

/**
 * Wendet eine Aktion an. `hinted` sagt, ob eine Aufgabe einen Hinweis hat (Text des Inhalts, nicht des Modells).
 * Ohne laufenden Versuch gelten nur Start, Wiederholung und der Weg zurück zum Start.
 */
export function applyQuizAction(
  quiz: Quiz,
  state: QuizRunState,
  action: QuizAction,
  hinted: (id: string) => boolean = () => false,
  context: QuizRunContext = {}
): { run: QuizRunState } | RunRefusal {
  const attempt = currentAttempt(quiz, state)
  const done = (next: QuizRunState | RunRefusal) => ('reason' in next ? next : { run: next })
  if (action.type === 'start') return done(start(quiz, state, action.mode, context))
  if (action.type === 'retry') return done(retry(quiz, state, context))
  if (action.type === 'regrade') return attempt ? refuse('conflict', '/type') : done(regradeShown(quiz, state))
  if (action.type === 'restart')
    return attempt ? refuse('conflict', '/type') : { run: { quiz: { attempts: historyOf(state) } } }
  if (!attempt) return refuse('conflict', '/type')
  const keep = (next: RunAttempt | RunRefusal) => ('reason' in next ? next : { run: { ...state, attempt: next } })
  if (action.type === 'review')
    return attempt.mode === 'learn' ? refuse('conflict', '/type') : keep({ ...attempt, review: true })
  if (action.type === 'submit') return done(submit(quiz, state, attempt, context))
  if (action.type === 'extend') return keep(extend(attempt, context))
  return keep(onTask(quiz, attempt, action, hinted, context))
}

/** Ein neuer Versuch: Aufgaben aus dem Pool zum Samen (32), ohne Pool alle in Autorenreihenfolge. */
function start(quiz: Quiz, state: QuizRunState, mode: QuizMode, context: QuizRunContext) {
  const all = () => quiz.tasks.map((task) => task.id)
  const order = (attemptId: string) => {
    const seed = context.seed ?? attemptId
    return context.startOrder ? context.startOrder(seed) : all()
  }
  const begun = begin(quiz, state, { mode, order }, context)
  if ('reason' in begun || !begun.attempt || !context.startOrder) return begun
  return { ...begun, attempt: { ...begun.attempt, seed: context.seed ?? begun.attempt.attemptId } }
}

/** Verlängert die Zeitgrenze des laufenden Selbsttests, auch nach Ablauf (32). */
function extend(attempt: RunAttempt, context: QuizRunContext): RunAttempt | RunRefusal {
  if (attempt.startedAt === undefined || !context.timeLimit) return refuse('conflict', '/type')
  const extensions = attempt.extensions ?? 0
  if (extensions >= MAX_EXTENSIONS) return breach('/type', 'too_many')
  return { ...attempt, extensions: extensions + 1 }
}
