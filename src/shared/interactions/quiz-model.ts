/**
 * Versionierte Quizaufgaben (fuehrung.md, Quiz; E2). Ein Quiz trägt seine ID,
 * eine Fassung ab 1 und Aufgaben mit stabilen IDs: Einzelwahl, Wahr/Falsch,
 * Mehrfachwahl, Kurztext, Zahl mit Einheit und Toleranz sowie manuell
 * bewerteter Freitext; dazu (Ticket 39) Zuordnung, Reihenfolge, Lückentext und
 * Bildmarkierung. Texte (Frage, Beschriftung, Erklärung) fallen beim Lesen
 * weg; für die Bewertung zählen nur IDs, Lösung, Punkte und Regeln.
 *
 * Alles, was eine Bewertung verändert, steht vorab in der Aufgabe: ganze
 * Punkte, Teilpunkte nur mit Gewichtung, Abzug, Rundung und Grenzen,
 * Normalisierung von Kurztext mit Sprache, Dezimaltrennzeichen und Einheiten.
 * Zahlen der Lösung sind Dezimaltext, nie Gleitkomma. Ein neuer Schlüssel ist
 * eine neue Fassung; ein Versuch bleibt an seine gebunden (quiz-scoring.ts).
 *
 * Eine Bedingung `when` nennt wie im Grilling eine Aufgabe und die Option, die
 * dort gewählt sein muss; Wahr/Falsch hat die Optionen `true` und `false`.
 */
import * as v from 'valibot'
import { counterSchema, filledText, localIdSchema } from './ids'
import { resolveActive, type QuestionModel } from './question-model'
import { invalidInput, refuse, type Refusal } from './reasons'

const MAX_TASKS = 200
const MAX_OPTIONS = 50
const MAX_POINTS = 1_000
const MAX_ACCEPTED = 20
const MAX_WEIGHT = 100
const MAX_GAPS = 20

const unique = (ids: readonly string[]): boolean => new Set(ids).size === ids.length
const integer = (min: number, max: number) => v.pipe(v.number(), v.safeInteger(), v.minValue(min), v.maxValue(max))
const percent = integer(0, 100)

const optionsSchema = v.pipe(
  v.array(v.object({ id: localIdSchema })),
  v.minLength(2),
  v.maxLength(MAX_OPTIONS),
  v.check((options) => unique(options.map((option) => option.id)))
)

const base = {
  id: localIdSchema,
  points: integer(1, MAX_POINTS),
  /** Anteil der Punkte, den ein genutzter Hinweis kostet. */
  hintPenaltyPercent: v.optional(percent, 0),
  when: v.optional(v.strictObject({ step: localIdSchema, equals: localIdSchema }))
}

const ROUNDINGS = ['down', 'half_up', 'up'] as const

/** Teilpunkte: je richtige Option `perCorrect`, je falsche `perWrong` Abzug, gerundet und begrenzt. */
const partialSchema = v.pipe(
  v.strictObject({
    perCorrect: integer(1, MAX_WEIGHT),
    perWrong: integer(0, MAX_WEIGHT),
    rounding: v.picklist(ROUNDINGS),
    minPercent: percent,
    maxPercent: percent
  }),
  v.check(({ minPercent, maxPercent }) => minPercent <= maxPercent)
)

const hasOption = (options: readonly { id: string }[], id: string) => options.some((option) => option.id === id)

const singleSchema = v.pipe(
  v.object({ ...base, kind: v.literal('single'), options: optionsSchema, correct: localIdSchema }),
  v.check(({ options, correct }) => hasOption(options, correct))
)

const trueFalseSchema = v.object({ ...base, kind: v.literal('true_false'), correct: v.boolean() })

const multipleSchema = v.pipe(
  v.object({
    ...base,
    kind: v.literal('multiple'),
    options: optionsSchema,
    correct: v.pipe(
      v.array(localIdSchema),
      v.minLength(1),
      v.check((ids) => unique(ids))
    ),
    partial: v.optional(partialSchema)
  }),
  v.check(({ options, correct }) => correct.every((id) => hasOption(options, id)))
)

function knownLocale(tag: string): boolean {
  try {
    return Intl.getCanonicalLocales(tag).length === 1
  } catch {
    return false
  }
}

const localeSchema = v.pipe(v.string(), v.regex(/^[a-zA-Z]{2,3}(-[a-zA-Z0-9]{2,8})*$/), v.check(knownLocale))

/** Wie Kurztext vor dem Vergleich angeglichen wird; jede Angabe ist Pflicht. */
const normalizeSchema = v.strictObject({
  locale: localeSchema,
  case: v.picklist(['ignore', 'exact']),
  whitespace: v.picklist(['collapse', 'exact']),
  diacritics: v.picklist(['ignore', 'exact'])
})

const shortTextSchema = v.object({
  ...base,
  kind: v.literal('short_text'),
  accepted: v.pipe(v.array(filledText(200)), v.minLength(1), v.maxLength(MAX_ACCEPTED)),
  normalize: normalizeSchema
})

/** Dezimaltext mit Punkt, höchstens 15 Stellen vor und 6 nach dem Komma. */
const decimal = (signed: boolean) =>
  v.pipe(v.string(), v.regex(signed ? /^-?\d{1,15}(\.\d{1,6})?$/ : /^\d{1,15}(\.\d{1,6})?$/))

const DECIMAL_SEPARATORS = ['point', 'comma', 'either'] as const

const numberSchema = v.object({
  ...base,
  kind: v.literal('number'),
  value: decimal(true),
  tolerance: decimal(false),
  /** Erlaubte Schreibweisen der Einheit, genau so verglichen. */
  units: v.pipe(v.array(filledText(20)), v.minLength(1), v.maxLength(10)),
  unitRequired: v.boolean(),
  decimalSeparator: v.picklist(DECIMAL_SEPARATORS)
})

const freeTextSchema = v.object({ ...base, kind: v.literal('free_text') })

const isPermutation = (order: readonly string[], ids: readonly string[]): boolean =>
  order.length === ids.length && unique(order) && order.every((id) => ids.includes(id))

/** Zuordnung (39): jede Vorgabe zu genau einer Option; eine Option darf mehreren Vorgaben dienen. */
const matchingSchema = v.pipe(
  v.object({
    ...base,
    kind: v.literal('matching'),
    prompts: v.pipe(
      v.array(v.object({ id: localIdSchema, match: localIdSchema })),
      v.minLength(2),
      v.maxLength(MAX_OPTIONS),
      v.check((prompts) => unique(prompts.map((prompt) => prompt.id)))
    ),
    options: optionsSchema,
    partial: v.optional(partialSchema)
  }),
  v.check(({ prompts, options }) => prompts.every((prompt) => hasOption(options, prompt.match)))
)

/** Reihenfolge (39): `correct` ordnet alle Einträge; Teilpunkte zählen Einträge an ihrem Platz. */
const orderingSchema = v.pipe(
  v.object({
    ...base,
    kind: v.literal('ordering'),
    items: optionsSchema,
    correct: v.array(localIdSchema),
    partial: v.optional(partialSchema)
  }),
  v.check(({ items, correct }) =>
    isPermutation(
      correct,
      items.map((item) => item.id)
    )
  )
)

/** Lückentext (39): je Lücke akzeptierte Texte, angeglichen wie Kurztext; Teilpunkte zählen Lücken. */
const clozeSchema = v.object({
  ...base,
  kind: v.literal('cloze'),
  gaps: v.pipe(
    v.array(
      v.object({
        id: localIdSchema,
        accepted: v.pipe(v.array(filledText(200)), v.minLength(1), v.maxLength(MAX_ACCEPTED))
      })
    ),
    v.minLength(1),
    v.maxLength(MAX_GAPS),
    v.check((gaps) => unique(gaps.map((gap) => gap.id)))
  ),
  normalize: normalizeSchema,
  partial: v.optional(partialSchema)
})

/** Bildmarkierung (39): die richtigen Bereiche, bewertet wie eine Mehrfachwahl; Lage und Bild trägt der Inhalt. */
const hotspotSchema = v.pipe(
  v.object({
    ...base,
    kind: v.literal('hotspot'),
    regions: optionsSchema,
    correct: v.pipe(
      v.array(localIdSchema),
      v.minLength(1),
      v.check((ids) => unique(ids))
    ),
    partial: v.optional(partialSchema)
  }),
  v.check(({ regions, correct }) => correct.every((id) => hasOption(regions, id)))
)

const taskSchema = v.variant('kind', [
  singleSchema,
  trueFalseSchema,
  multipleSchema,
  shortTextSchema,
  numberSchema,
  freeTextSchema,
  matchingSchema,
  orderingSchema,
  clozeSchema,
  hotspotSchema
])

const quizSchema = v.object({
  quizId: localIdSchema,
  version: counterSchema,
  passPercent: v.optional(percent),
  tasks: v.pipe(
    v.array(taskSchema),
    v.maxLength(MAX_TASKS),
    v.check((tasks) => unique(tasks.map((task) => task.id)))
  )
})

export type Quiz = v.InferOutput<typeof quizSchema>
export type QuizTask = Quiz['tasks'][number]
export type TaskOf<K extends QuizTask['kind']> = Extract<QuizTask, { kind: K }>

const TRUE_FALSE = [{ id: 'true' }, { id: 'false' }]

/** Worauf eine Bedingung zeigen darf: nur Einzelwahl und Wahr/Falsch haben eine einzelne Auswahl. */
function selectableOptions(task: QuizTask): { id: string }[] {
  if (task.kind === 'single') return task.options
  return task.kind === 'true_false' ? TRUE_FALSE : []
}

/**
 * Die Aufgaben als Fragemodell für die Pfade (26). Optionen tragen nur
 * Einzelwahl und Wahr/Falsch; eine Bedingung auf eine andere Aufgabe hat kein
 * Ziel und wird beim Lesen abgewiesen.
 */
export function pathModelOf(quiz: Quiz): QuestionModel {
  return {
    questions: quiz.tasks.map((task) => ({
      id: task.id,
      options: selectableOptions(task),
      required: true,
      ...(task.when && { when: task.when })
    }))
  }
}

/**
 * Nur die Form eines Quiz aus fremden Daten, ohne Prüfung der Bedingungen: für die Veröffentlichungsprüfung
 * (Ticket 12), die Kreise und fehlende Ziele als Befunde meldet statt als ersten Abweis.
 */
export function readQuizForm(raw: unknown): { quiz: Quiz } | Refusal<'invalid_input'> {
  const read = v.safeParse(quizSchema, raw)
  return read.success ? { quiz: read.output } : invalidInput(read.issues)
}

/** Ein Quiz aus fremden Daten; Bedingungen ohne Ziel oder im Kreis sind `invalid_input` mit Pfad. */
export function readQuiz(raw: unknown): { quiz: Quiz } | Refusal<'invalid_input'> {
  const read = readQuizForm(raw)
  if ('reason' in read) return read
  const [problem] = resolveActive(pathModelOf(read.quiz), () => undefined).problems
  if (!problem) return read
  const index = read.quiz.tasks.findIndex((task) => task.id === problem.questionId)
  return refuse('invalid_input', `/tasks/${index}/when`)
}
