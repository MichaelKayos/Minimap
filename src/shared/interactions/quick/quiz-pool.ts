/**
 * Aufgabenpool eines Quiz (agent-driven-interactions/32; fuehrung.md, Quiz: „Aufgabenpool … Eine zufällige
 * Reihenfolge muss pro Versuch reproduzierbar bleiben“). Rein und ohne Wurf; nur Inhalt, nie Teil des Schlüssels
 * (`quizKeyFingerprint`): Lernziel, Schwierigkeitsgrad und Pool ändern keine Bewertung.
 *
 * - Eine Aufgabe nennt optional ihr Lernziel (`objective`, eine ID aus `objectives`) und ihren Schwierigkeitsgrad
 *   (`difficulty`).
 * - `pool` schränkt die Aufgaben nach Lernzielen und Schwierigkeitsgraden ein (`eligible`), zieht je Versuch `draw`
 *   Gruppen und mischt sie mit `shuffle`. Eine Gruppe ist eine Aufgabe ohne Bedingung mit allen Aufgaben, deren
 *   Bedingungen auf sie zurückführen: Ein bedingter Pfad wird nie auseinandergerissen.
 * - Auswahl und Reihenfolge folgen allein aus dem Samen des Versuchs (`drawOrder`): derselbe Samen, dieselbe Folge.
 * - Vorab geprüft (`poolProblem`, beim Anlegen): Jede Aufgabe des Pools ist auf einem Pfad erreichbar, ihre Bedingung
 *   zeigt nicht aus dem Pool hinaus (Regel `in_pool`), und der Pool hat genug Gruppen für `draw`.
 */
import * as v from 'valibot'
import { filledText, localIdSchema } from '../ids'
import { checkQuestionModel } from '../model-check'
import { pathModelOf, type Quiz } from '../quiz-model'
import { breach, type Refusal } from '../reasons'
import { firstRepeat } from './choice'

export const QUIZ_DIFFICULTIES = ['basic', 'intermediate', 'advanced'] as const
export type QuizDifficulty = (typeof QUIZ_DIFFICULTIES)[number]

const MAX_OBJECTIVES = 20

/** Die Felder einer Aufgabe zum Pool. */
export const poolItemFields = {
  objective: v.optional(localIdSchema),
  difficulty: v.optional(v.picklist(QUIZ_DIFFICULTIES))
}

/** Die Felder des Inhalts zum Pool: Lernziele mit Beschriftung und die Regel des Pools. */
export const poolContentFields = {
  objectives: v.optional(
    v.pipe(
      v.array(v.strictObject({ id: localIdSchema, label: filledText(200) })),
      v.minLength(1),
      v.maxLength(MAX_OBJECTIVES)
    )
  ),
  pool: v.optional(
    v.strictObject({
      objectives: v.optional(v.pipe(v.array(localIdSchema), v.minLength(1), v.maxLength(MAX_OBJECTIVES))),
      difficulties: v.optional(v.pipe(v.array(v.picklist(QUIZ_DIFFICULTIES)), v.minLength(1), v.maxLength(3))),
      /** Gezogene Gruppen je Versuch; ohne alle. */
      draw: v.optional(v.pipe(v.number(), v.safeInteger(), v.minValue(1), v.maxValue(50))),
      /** Gruppen je Versuch mischen; ohne gilt die Reihenfolge des Autors. */
      shuffle: v.optional(v.boolean())
    })
  )
}

interface PoolItem {
  id: string
  objective?: string | undefined
  difficulty?: QuizDifficulty | undefined
}

interface PoolContent {
  items: readonly PoolItem[]
  objectives?: readonly { id: string }[] | undefined
  pool?:
    | {
        objectives?: readonly string[] | undefined
        difficulties?: readonly QuizDifficulty[] | undefined
        draw?: number | undefined
        shuffle?: boolean | undefined
      }
    | undefined
}

/** Ob eine Aufgabe die Einschränkung des Pools erfüllt; ohne Pool jede. */
function fitsPool(content: PoolContent, item: PoolItem): boolean {
  const { objectives, difficulties } = content.pool ?? {}
  if (objectives && (item.objective === undefined || !objectives.includes(item.objective))) return false
  return !difficulties || (item.difficulty !== undefined && difficulties.includes(item.difficulty))
}

/** Die Aufgaben des Pools in der Reihenfolge des Autors. */
export const eligibleTasks = (content: PoolContent): string[] =>
  content.items.filter((item) => fitsPool(content, item)).map((item) => item.id)

/** Die Gruppen des Pools: je Aufgabe ohne Bedingung sie und ihre bedingten Nachfolger, in Autorenreihenfolge. */
export function poolGroups(content: PoolContent, quiz: Quiz): string[][] {
  const eligible = new Set(eligibleTasks(content))
  const tasks = quiz.tasks.filter((task) => eligible.has(task.id))
  const whenOf = new Map(tasks.map((task) => [task.id, task.when?.step]))
  const rootOf = (id: string): string => {
    const seen = new Set<string>()
    let at = id
    for (let step = whenOf.get(at); step !== undefined && !seen.has(at); step = whenOf.get(at)) {
      seen.add(at)
      at = step
    }
    return at
  }
  const groups = new Map<string, string[]>()
  for (const task of tasks) {
    const root = rootOf(task.id)
    groups.set(root, [...(groups.get(root) ?? []), task.id])
  }
  return [...groups.values()]
}

/** FNV-1a über den Samen: der Anfang der Zufallsfolge, ganzzahlig. */
function hashSeed(seed: string): number {
  let hash = 0x811c9dc5
  for (const char of seed) hash = Math.imul(hash ^ (char.codePointAt(0) ?? 0), 0x01000193) >>> 0
  return hash
}

/** Mulberry32: eine reproduzierbare Folge von Zahlen in [0, 1) zu einem Samen, ohne `Math.random`. */
function randomOf(seed: string): () => number {
  let state = hashSeed(seed)
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let mixed = Math.imul(state ^ (state >>> 15), state | 1)
    mixed ^= mixed + Math.imul(mixed ^ (mixed >>> 7), mixed | 61)
    return ((mixed ^ (mixed >>> 14)) >>> 0) / 4_294_967_296
  }
}

/** Fisher-Yates mit der Folge des Samens. */
function shuffled<T>(list: readonly T[], random: () => number): T[] {
  const copy = [...list]
  for (let index = copy.length - 1; index > 0; index--) {
    const other = Math.floor(random() * (index + 1))
    const swap = copy[index] as T
    copy[index] = copy[other] as T
    copy[other] = swap
  }
  return copy
}

/**
 * Die Aufgabenfolge eines Versuchs zu seinem Samen: gezogene Gruppen, gemischt oder in Autorenreihenfolge. Ohne Pool
 * alle Aufgaben in Autorenreihenfolge.
 */
export function drawOrder(content: PoolContent, quiz: Quiz, seed: string): string[] {
  if (!content.pool) return quiz.tasks.map((task) => task.id)
  const groups = poolGroups(content, quiz)
  const random = randomOf(seed)
  const mixed = shuffled(groups, random)
  const drawn = mixed.slice(0, content.pool.draw ?? groups.length)
  const chosen = content.pool.shuffle ? drawn : groups.filter((group) => drawn.includes(group))
  return chosen.flat()
}

/** Wie viele Gruppen ein Versuch zieht und aus wie vielen Aufgaben; `undefined` ohne Pool. */
export function poolSize(
  content: PoolContent,
  quiz: Quiz
): { draw: number; groups: number; tasks: number } | undefined {
  if (!content.pool) return undefined
  const groups = poolGroups(content, quiz)
  return {
    draw: Math.min(content.pool.draw ?? groups.length, groups.length),
    groups: groups.length,
    tasks: groups.flat().length
  }
}

/** Lernziele: eindeutig, jede Aufgabe und der Pool nennen nur bekannte. */
function objectiveProblem(content: PoolContent): Refusal<'invalid_input'> | undefined {
  const known = (content.objectives ?? []).map((objective) => objective.id)
  const twice = firstRepeat(known)
  if (twice !== undefined) return breach(`/content/objectives/${twice}/id`, 'unique_ids')
  const item = content.items.findIndex((each) => each.objective !== undefined && !known.includes(each.objective))
  if (item >= 0) return breach(`/content/items/${item}/objective`, 'known_option')
  const wanted = content.pool?.objectives ?? []
  const unknown = wanted.findIndex((id) => !known.includes(id))
  if (unknown >= 0) return breach(`/content/pool/objectives/${unknown}`, 'known_option')
  const repeated = firstRepeat(wanted)
  return repeated === undefined ? undefined : breach(`/content/pool/objectives/${repeated}`, 'unique_ids')
}

/**
 * Die Vorabprüfung des Pools gegen das geprüfte Modell: Jede Aufgabe des Pools ist auf einem Pfad erreichbar (die
 * Prüfung der Pfade aus 26 über genau die Aufgaben des Pools), und `draw` passt zu den Gruppen. Pfad ab `/content`.
 */
export function poolProblem(content: PoolContent, quiz: Quiz): Refusal<'invalid_input'> | undefined {
  const objectives = objectiveProblem(content)
  if (objectives || !content.pool) return objectives
  const eligible = new Set(eligibleTasks(content))
  if (eligible.size === 0) return breach('/content/pool', 'too_few')
  const model = pathModelOf({ ...quiz, tasks: quiz.tasks.filter((task) => eligible.has(task.id)) })
  const [finding] = checkQuestionModel(model)
  if (finding?.at !== undefined) {
    const index = content.items.findIndex((item) => item.id === finding.at)
    return breach(`/content/items/${index}/when`, 'in_pool')
  }
  const groups = poolGroups(content, quiz).length
  const draw = content.pool.draw
  return draw !== undefined && draw > groups ? breach('/content/pool/draw', 'too_many') : undefined
}
