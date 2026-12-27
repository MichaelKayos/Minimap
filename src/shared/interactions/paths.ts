/**
 * Fragepfade und lokale Entwürfe (fuehrung.md, Grilling; Q20, Q33, E1). Reine
 * Funktionen über ein Fragemodell und die gespeicherte Ansicht: Ein Zweig in
 * `branches` gehört zu genau einer Frage und trägt deren ID als Schlüssel.
 *
 * - Aktiv ist, was die Bedingungen über alle Ebenen erlauben; gezählt wird die
 *   aktuelle Auswahl, auch unbestätigt. Freitext ist nie eine Auswahl.
 * - Inaktive Zweige bleiben samt Kommentar gespeichert, verlieren aber ihre
 *   Bestätigung und wirken weder auf Fortschritt, Pflichtprüfung, Vorschau,
 *   Bewertung noch Übermittlung.
 * - Eine Bestätigung hält ihre Grundlage fest (Voraussetzungen, Empfehlung).
 *   Weicht sie nach Wiederaufnahme ab oder kehrt ein Zweig zurück, ist die
 *   Antwort veraltet und braucht eine neue Bestätigung.
 */
import * as v from 'valibot'
import { parsedOr } from '../util/lenient'
import { sameJson } from './canonical-json'
import type { CheckpointView } from './checkpoint'
import { localIdSchema } from './ids'
import { prerequisitesOf, resolveActive, type ActiveSet, type Question, type QuestionModel } from './question-model'

type Branches = CheckpointView['branches']['active']
type Branch = Branches[string]
type Basis = NonNullable<Branch['basis']>

const text = v.pipe(v.string(), v.nonEmpty(), v.maxLength(2_000), v.regex(/\S/))
const draftSchema = v.union([
  v.strictObject({ option: localIdSchema, comment: v.optional(text) }),
  v.strictObject({ text, comment: v.optional(text) })
])

/** Eine lokale Antwort: eine Option oder Freitext zur Klärung, je mit optionalem Kommentar. */
export type AnswerDraft = v.InferOutput<typeof draftSchema>

/** Eine Antwort im Ergebnis eines Grillings (`answers[{stepId, optionId|text, comment?}]`). */
type GrillingAnswer = { stepId: string; comment?: string } & ({ optionId: string } | { text: string })

type StaleCause =
  /** Der Zweig war inaktiv und gilt wieder; der Entwurf blieb erhalten. */
  | 'reactivated'
  /** Die Voraussetzungen der Frage sind andere als bei der Bestätigung. */
  | 'prerequisite_changed'
  /** Die Empfehlung ist eine andere als bei der Bestätigung. */
  | 'recommendation_changed'

type QuestionStatus =
  | { status: 'open' }
  | { status: 'draft' }
  | { status: 'confirmed' }
  | { status: 'stale'; cause: StaleCause }

/** Der ausgewertete Pfad: nur aktive Fragen tragen einen Stand und zählen. */
interface PathState extends ActiveSet {
  /** Fragen des Modells, die gerade nicht gelten, in Modellreihenfolge. */
  inactive: string[]
  questions: Record<string, QuestionStatus>
  /** Bestätigte aktive Fragen von allen aktiven; bei leerer Menge 0 von 0. */
  progress: { done: number; total: number }
  /** Aktive Fragen, die den Abschluss sperren: Entwurf, veraltet oder offene Pflicht. */
  blocking: string[]
  complete: boolean
}

const own = (branches: Branches, id: string): Branch | undefined =>
  Object.hasOwn(branches, id) ? branches[id] : undefined

const branchOf = (view: CheckpointView, id: string): Branch | undefined =>
  own(view.branches.active, id) ?? own(view.branches.inactive, id)

const without = (branches: Branches, id: string): Branches =>
  Object.fromEntries(Object.entries(branches).filter(([key]) => key !== id))

const readDraft = (branch: Branch | undefined): AnswerDraft | undefined => parsedOr(draftSchema, branch?.answers)

/** Der Entwurf, wenn er zur Frage passt; eine Option, die das Modell nicht mehr hat, zählt als offen. */
function usableDraft(question: Question, branch: Branch | undefined): AnswerDraft | undefined {
  const draft = readDraft(branch)
  if (draft && 'option' in draft && !question.options.some((option) => option.id === draft.option)) return undefined
  return draft
}

function selectionOf(view: CheckpointView): (id: string) => string | undefined {
  return (id) => {
    const draft = readDraft(branchOf(view, id))
    return draft && 'option' in draft ? draft.option : undefined
  }
}

/** Die aktiven Fragen zum Stand der Ansicht; Grundlage für Pfad, Vorschau und Bewertung. */
export const activeQuestions = (model: QuestionModel, view: CheckpointView): ActiveSet =>
  resolveActive(model, selectionOf(view))

function basisFor(model: QuestionModel, question: Question): Basis {
  const prerequisites = prerequisitesOf(model, question.id)
  return question.recommendation === undefined
    ? { prerequisites }
    : { prerequisites, recommendation: question.recommendation }
}

function changeOf(stored: Basis, current: Basis): StaleCause | undefined {
  if (!sameJson(stored.prerequisites, current.prerequisites)) return 'prerequisite_changed'
  return stored.recommendation === current.recommendation ? undefined : 'recommendation_changed'
}

/** Ohne gespeicherte Grundlage gilt eine Bestätigung als gegen nichts getroffen. */
const NO_BASIS: Basis = { prerequisites: {} }

function statusOf(model: QuestionModel, question: Question, branch: Branch | undefined): QuestionStatus {
  if (!branch || !usableDraft(question, branch)) return { status: 'open' }
  if (!branch.confirmed && !branch.basis) return { status: 'draft' }
  const changed = changeOf(branch.basis ?? NO_BASIS, basisFor(model, question))
  const cause = changed ?? (branch.confirmed ? undefined : 'reactivated')
  return cause ? { status: 'stale', cause } : { status: 'confirmed' }
}

const blocks = (question: Question, { status }: QuestionStatus): boolean =>
  status === 'draft' || status === 'stale' || (status === 'open' && question.required)

/** Wertet den Pfad aus: aktive und inaktive Fragen, Stand je aktiver Frage, Fortschritt und Sperren. */
export function evaluatePath(model: QuestionModel, view: CheckpointView): PathState {
  const { active, problems } = activeQuestions(model, view)
  const isActive = new Set(active)
  const questions: Record<string, QuestionStatus> = {}
  const blocking: string[] = []
  for (const question of model.questions.filter(({ id }) => isActive.has(id))) {
    const status = statusOf(model, question, branchOf(view, question.id))
    questions[question.id] = status
    if (blocks(question, status)) blocking.push(question.id)
  }
  const done = Object.values(questions).filter(({ status }) => status === 'confirmed').length
  return {
    active,
    problems,
    inactive: model.questions.filter(({ id }) => !isActive.has(id)).map(({ id }) => id),
    questions,
    progress: { done, total: active.length },
    blocking,
    complete: problems.length === 0 && blocking.length === 0
  }
}

/**
 * Ordnet die Zweige nach dem aktuellen Pfad: Aktive Fragen nach `active`, alle
 * übrigen, auch dem Modell unbekannte, nach `inactive` ohne Bestätigung.
 * Entwürfe, Kommentare und Grundlage bleiben; zweimal angewandt ändert nichts.
 */
export function reconcileBranches(model: QuestionModel, view: CheckpointView): CheckpointView {
  const isActive = new Set(activeQuestions(model, view).active)
  const active: Branches = {}
  const inactive: Branches = {}
  for (const [id, branch] of [...Object.entries(view.branches.active), ...Object.entries(view.branches.inactive)]) {
    if (isActive.has(id)) active[id] = branch
    else inactive[id] = { ...branch, confirmed: false }
  }
  return { ...view, branches: { active, inactive } }
}

/** Setzt oder löscht (`undefined`) den Entwurf einer Frage; er ist unbestätigt, danach gilt der neue Pfad. */
export function answerQuestion(
  model: QuestionModel,
  view: CheckpointView,
  questionId: string,
  draft: AnswerDraft | undefined
): CheckpointView {
  const active = without(view.branches.active, questionId)
  if (draft) active[questionId] = { answers: { ...draft }, confirmed: false }
  return reconcileBranches(model, {
    ...view,
    branches: { active, inactive: without(view.branches.inactive, questionId) }
  })
}

/**
 * Bestätigt die genannten aktiven, beantworteten Fragen gegen ihre jetzige
 * Grundlage; andere bleiben. Ordnet vorher die Zweige, damit auch eine nach
 * Wiederaufnahme zurückgekehrte Frage bestätigt werden kann.
 */
export function confirmAnswers(
  model: QuestionModel,
  view: CheckpointView,
  questionIds: readonly string[]
): CheckpointView {
  const placed = reconcileBranches(model, view)
  const active: Branches = { ...placed.branches.active }
  for (const question of model.questions) {
    const branch = own(active, question.id)
    if (!branch || !questionIds.includes(question.id) || !usableDraft(question, branch)) continue
    active[question.id] = { ...branch, confirmed: true, basis: basisFor(model, question) }
  }
  return { ...placed, branches: { ...placed.branches, active } }
}

function toAnswer(stepId: string, draft: AnswerDraft): GrillingAnswer {
  const comment = draft.comment === undefined ? {} : { comment: draft.comment }
  return 'option' in draft ? { stepId, optionId: draft.option, ...comment } : { stepId, text: draft.text, ...comment }
}

/** Was übermittelt werden darf: nur aktive, bestätigte und nicht veraltete Antworten, in Modellreihenfolge. */
export function submittableAnswers(model: QuestionModel, view: CheckpointView): GrillingAnswer[] {
  const { questions } = evaluatePath(model, view)
  const answers: GrillingAnswer[] = []
  for (const question of model.questions) {
    if (questions[question.id]?.status !== 'confirmed') continue
    const draft = usableDraft(question, branchOf(view, question.id))
    if (draft) answers.push(toAnswer(question.id, draft))
  }
  return answers
}
