/**
 * Der Inhalt eines Quiz (agent-driven-interactions/28; fuehrung.md, Quiz; Q92 „die Abbildung von `quiz.items`
 * legt 28 fest“): `title` und `items` wie im Kurzformat (specs/mcp/quick.mjs), dazu optional `quizId`, `version`,
 * Lernziel (`goal`) und Bestehensgrenze. Eine Aufgabe trägt ihre Texte (Frage, Beschriftungen, Hinweis, Erklärung,
 * Beleg) und die Felder des Modells aus 27 (`quiz-model.ts`) unter denselben Namen.
 *
 * Abbildung einer Aufgabe auf das Modell:
 * - Ohne `kind` folgt die Art aus `correct`: ein Wahrheitswert ist Wahr/Falsch, eine Liste mit einer ID Einzelwahl,
 *   mit mehreren Mehrfachwahl (exakte Menge). So passt das Beispiel des Kurzformats unverändert.
 * - Einzelwahl nennt ihre Lösung wie Mehrfachwahl als Liste, mit genau einer ID.
 * - Vorgaben: ein Punkt, Kurztext ohne Groß- und Kleinschreibung mit zusammengefasstem Leerraum, Zahl ohne
 *   Toleranz mit Punkt oder Komma und ohne Pflicht zur Einheit.
 * - Zuordnung, Reihenfolge, Lückentext und Bildmarkierung (Ticket 39) nennen ihre Art immer in `kind`; ihre Felder
 *   und Regeln stehen in `quiz-content-kinds.ts`.
 * - Felder einer anderen Art sind `unknown_field`; Regeln des Modells (Bedingungen, Muster der Zahlen,
 *   Normalisierung, Teilpunkte) prüft `readQuiz`, ihr Pfad zeigt auf die Aufgabe unter `/content/items`.
 * - Lernziele, Schwierigkeitsgrad und Pool (Ticket 32, `quiz-pool.ts`) sowie die Zeitgrenze (`quiz-time.ts`) stehen
 *   nur im Inhalt, nie im Modell: Sie ändern weder Bewertung noch Schlüssel.
 */
import * as v from 'valibot'
import { counterSchema, filledText, localIdSchema } from '../ids'
import { readQuiz, type Quiz } from '../quiz-model'
import { breach, type Refusal } from '../reasons'
import { firstRepeat } from './choice'
import { poolContentFields, poolItemFields, poolProblem } from './quiz-pool'
import { quizTimeLimitSchema } from '../quiz-time'
import {
  EXTENDED_FIELDS,
  EXTENDED_QUIZ_KINDS,
  EXTENDED_REQUIRED,
  extendedItemFields,
  extendedItemProblem,
  extendedModelFields,
  isExtendedKind
} from './quiz-content-kinds'

export const QUIZ_TASK_KINDS = [
  'single',
  'multiple',
  'true_false',
  'short_text',
  'number',
  'free_text',
  ...EXTENDED_QUIZ_KINDS
] as const
type QuizTaskKind = (typeof QUIZ_TASK_KINDS)[number]

const integer = (min: number, max: number) => v.pipe(v.number(), v.safeInteger(), v.minValue(min), v.maxValue(max))

const optionsSchema = v.pipe(
  v.array(v.strictObject({ id: localIdSchema, label: filledText(200) })),
  v.minLength(2),
  v.maxLength(50)
)

/** Felder des Modells je Art; ihre Form prüft `readQuiz`. */
const KIND_FIELDS: Readonly<Record<QuizTaskKind, readonly string[]>> = {
  single: ['options', 'correct'],
  multiple: ['options', 'correct', 'partial'],
  true_false: ['correct'],
  short_text: ['accepted', 'normalize'],
  number: ['value', 'tolerance', 'units', 'unitRequired', 'decimalSeparator'],
  free_text: [],
  ...EXTENDED_FIELDS
}

/** Pflichtfelder je Art. */
const REQUIRED: Readonly<Record<QuizTaskKind, readonly string[]>> = {
  single: ['options', 'correct'],
  multiple: ['options', 'correct'],
  true_false: ['correct'],
  short_text: ['accepted'],
  number: ['value', 'units'],
  free_text: [],
  ...EXTENDED_REQUIRED
}

const MODEL_FIELDS = [...new Set(Object.values(KIND_FIELDS).flat())]

const itemSchema = v.strictObject({
  id: localIdSchema,
  kind: v.optional(v.picklist(QUIZ_TASK_KINDS)),
  question: filledText(2_000),
  points: v.optional(integer(1, 1_000)),
  options: v.optional(optionsSchema),
  correct: v.optional(v.union([v.pipe(v.array(localIdSchema), v.minLength(1), v.maxLength(50)), v.boolean()])),
  partial: v.optional(v.unknown()),
  accepted: v.optional(v.unknown()),
  normalize: v.optional(v.unknown()),
  value: v.optional(v.unknown()),
  tolerance: v.optional(v.unknown()),
  units: v.optional(v.unknown()),
  unitRequired: v.optional(v.unknown()),
  decimalSeparator: v.optional(v.unknown()),
  hint: v.optional(filledText(2_000)),
  hintPenaltyPercent: v.optional(integer(0, 100)),
  explanation: v.optional(filledText(2_000)),
  /** Ein Beleg als Text, etwa Datei und Abschnitt; er gewährt keinen Zugriff (sicherheit.md). */
  evidence: v.optional(filledText(500)),
  when: v.optional(v.unknown()),
  ...extendedItemFields,
  ...poolItemFields
})

export const quizContentSchema = v.strictObject({
  type: v.literal('quiz'),
  title: filledText(200),
  quizId: v.optional(localIdSchema),
  version: v.optional(counterSchema),
  goal: v.optional(filledText(500)),
  passPercent: v.optional(integer(0, 100)),
  items: v.pipe(v.array(itemSchema), v.minLength(1), v.maxLength(50)),
  ...poolContentFields,
  /** Zeitgrenze je Selbsttest (Ticket 32). */
  timeLimit: v.optional(quizTimeLimitSchema)
})

export type QuizContent = v.InferOutput<typeof quizContentSchema>
export type QuizItem = QuizContent['items'][number]

/** Die Art einer Aufgabe: angegeben oder aus `correct` abgeleitet; `undefined`, wenn beides fehlt. */
export function kindOf(item: QuizItem): QuizTaskKind | undefined {
  if (item.kind) return item.kind
  if (typeof item.correct === 'boolean') return 'true_false'
  if (!item.correct) return undefined
  return item.correct.length > 1 ? 'multiple' : 'single'
}

const DEFAULT_NORMALIZE = { locale: 'en', case: 'ignore', whitespace: 'collapse', diacritics: 'exact' } as const

/** Nur die Felder, die die Aufgabe nennt. */
const present = (item: QuizItem, keys: readonly string[]): Record<string, unknown> =>
  Object.fromEntries(keys.flatMap((key) => (Object.hasOwn(item, key) ? [[key, item[key as keyof QuizItem]]] : [])))

/** Die Felder des Modells zu einer Aufgabe, mit den Vorgaben ihrer Art. */
function modelFields(item: QuizItem, kind: QuizTaskKind): Record<string, unknown> {
  if (isExtendedKind(kind)) return extendedModelFields(item, kind, DEFAULT_NORMALIZE)
  const given = present(item, KIND_FIELDS[kind])
  const ids = (item.options ?? []).map(({ id }) => ({ id }))
  if (kind === 'single') return { ...given, options: ids, correct: Array.isArray(item.correct) && item.correct[0] }
  if (kind === 'multiple') return { ...given, options: ids }
  if (kind === 'short_text') return { normalize: DEFAULT_NORMALIZE, ...given }
  if (kind === 'number') return { tolerance: '0', unitRequired: false, decimalSeparator: 'either', ...given }
  return given
}

/** Das Modell aus 27 zu einem Inhalt, noch ungeprüft; ohne ableitbare Art fehlt die Aufgabe nicht, sie hat `kind` leer. */
function rawModelOf(content: QuizContent): Record<string, unknown> {
  return {
    quizId: content.quizId ?? 'quiz',
    version: content.version ?? 1,
    ...(content.passPercent !== undefined && { passPercent: content.passPercent }),
    tasks: content.items.map((item) => {
      const kind = kindOf(item)
      return {
        id: item.id,
        kind,
        points: item.points ?? 1,
        ...present(item, ['hintPenaltyPercent', 'when']),
        ...(kind && modelFields(item, kind))
      }
    })
  }
}

/** Der erste Verstoß einer Aufgabe gegen ihre Art: fehlende Art, fremde oder fehlende Felder, Lösung ohne Option. */
function itemProblem(item: QuizItem, at: string): Refusal<'invalid_input'> | undefined {
  const kind = kindOf(item)
  if (!kind) return breach(`${at}/kind`, 'required')
  const foreign = MODEL_FIELDS.find((key) => Object.hasOwn(item, key) && !KIND_FIELDS[kind].includes(key))
  if (foreign) return breach(`${at}/${foreign}`, 'unknown_field')
  const missing = REQUIRED[kind].find((key) => item[key as keyof QuizItem] === undefined)
  if (missing) return breach(`${at}/${missing}`, 'required')
  if (isExtendedKind(kind)) return extendedItemProblem(item, kind, at)
  if (kind === 'true_false')
    return typeof item.correct === 'boolean' ? undefined : breach(`${at}/correct`, 'wrong_type')
  if (kind !== 'single' && kind !== 'multiple') return undefined
  return choiceItemProblem(item, kind, at)
}

/** Einzel- und Mehrfachwahl: Lösung als Liste, eindeutige Optionen und Lösungen, nur angebotene Optionen. */
function choiceItemProblem(
  item: QuizItem,
  kind: 'single' | 'multiple',
  at: string
): Refusal<'invalid_input'> | undefined {
  if (!Array.isArray(item.correct)) return breach(`${at}/correct`, 'wrong_type')
  if (kind === 'single' && item.correct.length > 1) return breach(`${at}/correct`, 'too_many')
  const options = item.options ?? []
  const twice = firstRepeat(options.map((option) => option.id))
  if (twice !== undefined) return breach(`${at}/options/${twice}/id`, 'unique_ids')
  const twiceCorrect = firstRepeat(item.correct)
  if (twiceCorrect !== undefined) return breach(`${at}/correct/${twiceCorrect}`, 'unique_ids')
  const unknown = item.correct.findIndex((id) => !options.some((option) => option.id === id))
  return unknown < 0 ? undefined : breach(`${at}/correct/${unknown}`, 'known_option')
}

/** Ein Pfad des Modells (`/tasks/…`) als Pfad im Inhalt. */
const contentPath = (path: string | undefined): string =>
  path?.startsWith('/tasks') ? `/content/items${path.slice('/tasks'.length)}` : `/content${path ?? ''}`

/** Die fachlichen Regeln des Inhalts; Pfad ab `/content`. */
export function quizContentProblem(content: QuizContent): Refusal<'invalid_input'> | undefined {
  const twice = firstRepeat(content.items.map((item) => item.id))
  if (twice !== undefined) return breach(`/content/items/${twice}/id`, 'unique_ids')
  for (const [index, item] of content.items.entries()) {
    const problem = itemProblem(item, `/content/items/${index}`)
    if (problem) return problem
  }
  const read = readQuiz(rawModelOf(content))
  return 'reason' in read
    ? breach(contentPath(read.path), read.rule ?? 'invalid_value')
    : poolProblem(content, read.quiz)
}

/** Das geprüfte Modell aus 27 zu einem Inhalt; `undefined`, wenn der Inhalt die Regeln verletzt. */
export function quizModelOf(content: QuizContent): Quiz | undefined {
  const read = readQuiz(rawModelOf(content))
  return 'reason' in read ? undefined : read.quiz
}
