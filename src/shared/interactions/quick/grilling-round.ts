/**
 * Der lokale Entwurf einer Fragerunde (agent-driven-interactions/15, fuehrung.md „Grilling“, E1): geführte Ansicht
 * und Übersicht lesen und ändern denselben Entwurf. Rein, ohne Uhr und ohne Modellaufruf; die Pfade rechnet 26
 * (`paths.ts`), hier kommen Schritt, Gruppe, Überspringen, Kommentar ohne Antwort und die Sammelwahl dazu.
 *
 * - Wählen und eigene Antwort setzen einen unbestätigten Entwurf; „Weiter“ bestätigt die gezeigte Frage oder Gruppe
 *   und geht zur nächsten aktiven, nach der letzten zur Übersicht.
 * - Überspringen merkt die Frage als offen und geht weiter; sie sperrt den Abschluss, wenn sie Pflicht ist.
 * - Ein Kommentar gehört zu genau einer Frage und ihrem Zweig; er überdauert einen Wechsel der Antwort.
 * - Die Sammelwahl übernimmt die Empfehlungen der gerade aktiven Fragen und bestätigt sie; eine veraltete Antwort
 *   bleibt zur erneuten Prüfung stehen, Kommentare bleiben.
 * - Die Restlänge ist unbekannt, solange eine unbestätigte aktive Frage weitere Fragen freischalten kann; dann gibt
 *   es nur die Zahl der bestätigten, keine Gesamtzahl.
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { branchesSchema } from '../branches'
import type { CheckpointView } from '../checkpoint'
import { filledText, localIdSchema } from '../ids'
import {
  activeQuestions,
  answerQuestion,
  confirmAnswers,
  evaluatePath,
  reconcileBranches,
  submittableAnswers,
  type AnswerDraft
} from '../paths'
import { modelOf, offersOption, stepOf, type GrillingFrame } from './grilling-steps'

type Branches = CheckpointView['branches']

/** Der Entwurf: Zweige je Frage (26), übersprungene Fragen, gezeigter Schritt und ob die Übersicht offen ist. */
export const grillingDraftSchema = v.object({
  branches: branchesSchema,
  skipped: v.pipe(v.array(localIdSchema), v.maxLength(200)),
  step: v.exactOptional(localIdSchema),
  overview: v.exactOptional(v.literal(true))
})
export type GrillingDraft = v.InferOutput<typeof grillingDraftSchema>

/** Ein Entwurf ohne Antworten, gezeigt ab der ersten aktiven Frage. */
export const EMPTY_ROUND: GrillingDraft = { branches: { active: {}, inactive: {} }, skipped: [] }

const stepId = { stepId: localIdSchema }

/** Ein lokaler Schritt in der Runde; keiner sendet etwas. */
export const grillingOpSchema = v.variant('op', [
  v.strictObject({ op: v.literal('choose'), ...stepId, optionId: localIdSchema }),
  v.strictObject({ op: v.literal('own'), ...stepId, text: filledText(2_000) }),
  /** Ein leerer Text löscht den Kommentar. */
  v.strictObject({ op: v.literal('comment'), ...stepId, text: v.pipe(v.string(), v.maxLength(2_000)) }),
  v.strictObject({ op: v.literal('next'), ...stepId }),
  v.strictObject({ op: v.literal('skip'), ...stepId }),
  v.strictObject({ op: v.literal('show'), ...stepId }),
  v.strictObject({ op: v.literal('overview') }),
  v.strictObject({ op: v.literal('recommended') })
])
export type GrillingOp = v.InferOutput<typeof grillingOpSchema>

/** Eine Antwort im Ergebnis (`answers[{stepId, optionId|text, comment?}]`). */
export type GrillingAnswer = ReturnType<typeof submittableAnswers>[number]

type PathState = ReturnType<typeof evaluatePath>
type StepStatus = PathState['questions'][string]
export type StaleCause = Extract<StepStatus, { status: 'stale' }>['cause']

/** Der Stand einer aktiven Frage; `skipped` ist eine offene oder entworfene Frage, die der Nutzer zurückstellte. */
export type StepState = StepStatus['status'] | 'skipped'

export interface GrillingRound {
  /** Die aktiven Fragen in Reihenfolge der Runde; nur sie zählen. */
  active: string[]
  /** Die aktiven Fragen in Einheiten der geführten Ansicht: eine Frage oder eine eng gekoppelte Gruppe. */
  units: string[][]
  /** Die gezeigte Einheit; `undefined` ist die Übersicht. */
  current: string[] | undefined
  states: Record<string, StepState>
  /** Warum eine Antwort erneut zu prüfen ist, je veralteter Frage. */
  stale: Record<string, StaleCause>
  /** Aktive Fragen ohne bestätigte Antwort, und die bestätigten, je in Reihenfolge. */
  open: string[]
  confirmed: string[]
  /** Bestätigte von allen aktiven; ohne `total`, solange offene Antworten weitere Fragen freischalten können. */
  progress: { done: number; total?: number }
  /** Ob gesendet werden darf: kein Pfadfehler, keine offene Pflicht, kein Entwurf, nichts Veraltetes. */
  complete: boolean
  /** Was gesendet würde: nur aktive, bestätigte Antworten mit ihrem Kommentar. */
  answers: GrillingAnswer[]
}

/** Was im Zweig einer Frage steht, auch ein Kommentar ohne Antwort. */
export interface StepEntry {
  option?: string
  text?: string
  comment?: string
}

const viewOf = (draft: GrillingDraft): CheckpointView => ({ branches: draft.branches })

const own = (branches: Branches['active'], id: string) => (Object.hasOwn(branches, id) ? branches[id] : undefined)

const branchOf = (draft: GrillingDraft, id: string) =>
  own(draft.branches.active, id) ?? own(draft.branches.inactive, id)

const textOf = (value: unknown): string | undefined => (typeof value === 'string' && value.trim() ? value : undefined)

/** Antwort und Kommentar einer Frage, wie sie im Entwurf stehen; fremde Teile fallen weg. */
export function entryOf(draft: GrillingDraft, id: string): StepEntry {
  const answers = branchOf(draft, id)?.answers
  if (!isRecord(answers)) return {}
  const option = textOf(answers['option'])
  const text = option === undefined ? textOf(answers['text']) : undefined
  const comment = textOf(answers['comment'])
  return {
    ...(option !== undefined && { option }),
    ...(text !== undefined && { text }),
    ...(comment !== undefined && { comment })
  }
}

/** Die aktiven Fragen in Einheiten: aufeinanderfolgende aktive Schritte derselben Gruppe stehen zusammen. */
function unitsOf(frame: GrillingFrame, active: readonly string[]): string[][] {
  const units: string[][] = []
  let group: string | undefined
  for (const id of active) {
    const next = stepOf(frame, id)?.group
    const last = units.at(-1)
    if (last && next !== undefined && next === group) last.push(id)
    else units.push([id])
    group = next
  }
  return units
}

function stateOf(status: StepStatus | undefined, skipped: boolean): StepState {
  const base = status?.status ?? 'open'
  return skipped && (base === 'open' || base === 'draft') ? 'skipped' : base
}

/** Ob die Restlänge feststeht: Keine unbestätigte aktive Frage ist Bedingung einer anderen Frage. */
function lengthKnown(frame: GrillingFrame, path: PathState): boolean {
  const targets = new Set(frame.steps.flatMap((step) => (step.when ? [step.when.step] : [])))
  return path.active.every((id) => !targets.has(id) || path.questions[id]?.status === 'confirmed')
}

/** Die gezeigte Einheit: die des gemerkten Schritts, sonst die erste nicht ganz bestätigte, sonst die Übersicht. */
function currentOf(draft: GrillingDraft, units: string[][], states: Record<string, StepState>) {
  if (draft.overview) return undefined
  const marked = draft.step === undefined ? undefined : units.find((unit) => unit.includes(draft.step ?? ''))
  return marked ?? units.find((unit) => unit.some((id) => states[id] !== 'confirmed'))
}

/** Wertet den Entwurf aus: aktive Fragen, Stände, Fortschritt, Abschluss und Nutzlast. */
export function roundOf(frame: GrillingFrame, draft: GrillingDraft): GrillingRound {
  const model = modelOf(frame)
  const path = evaluatePath(model, viewOf(draft))
  const states: Record<string, StepState> = {}
  const stale: Record<string, StaleCause> = {}
  for (const id of path.active) {
    const status = path.questions[id]
    states[id] = stateOf(status, draft.skipped.includes(id))
    if (status?.status === 'stale') stale[id] = status.cause
  }
  const units = unitsOf(frame, path.active)
  const confirmed = path.active.filter((id) => states[id] === 'confirmed')
  return {
    active: path.active,
    units,
    current: currentOf(draft, units, states),
    states,
    stale,
    open: path.active.filter((id) => states[id] !== 'confirmed'),
    confirmed,
    progress: {
      done: confirmed.length,
      ...(lengthKnown(frame, path) && { total: path.active.length })
    },
    complete: path.complete,
    answers: submittableAnswers(model, viewOf(draft))
  }
}

/** Setzt die Antwort einer Frage; ihr Kommentar bleibt, die Frage gilt nicht mehr als übersprungen. */
function answered(frame: GrillingFrame, draft: GrillingDraft, id: string, answer: AnswerDraft): GrillingDraft {
  const { comment } = entryOf(draft, id)
  const kept: AnswerDraft = comment === undefined ? answer : { ...answer, comment }
  const next = answerQuestion(modelOf(frame), viewOf(draft), id, kept)
  return { ...draft, branches: next.branches, skipped: draft.skipped.filter((each) => each !== id) }
}

/** Setzt oder löscht den Kommentar einer aktiven Frage; Antwort und Bestätigung bleiben. */
function commented(draft: GrillingDraft, id: string, text: string): GrillingDraft {
  const branch = own(draft.branches.active, id)
  const answers = isRecord(branch?.answers) ? { ...branch.answers } : {}
  delete answers['comment']
  if (text.trim()) answers['comment'] = text
  const kept = branch ? { ...branch, answers } : { answers, confirmed: false }
  const active = { ...draft.branches.active, [id]: kept }
  if (!branch && !text.trim()) return draft
  return { ...draft, branches: { ...draft.branches, active } }
}

const isActive = (frame: GrillingFrame, draft: GrillingDraft, id: string): boolean =>
  activeQuestions(modelOf(frame), viewOf(draft)).active.includes(id)

/** Die Einheit einer aktiven Frage. */
const unitOf = (frame: GrillingFrame, draft: GrillingDraft, id: string): string[] | undefined =>
  unitsOf(frame, activeQuestions(modelOf(frame), viewOf(draft)).active).find((unit) => unit.includes(id))

/**
 * Nach einer Einheit weiter: die erste aktive Einheit dahinter im neuen Pfad, in der noch etwas offen ist, sonst die
 * Übersicht. So führt eine geänderte Antwort aus der Übersicht direkt zu den neuen oder erneut zu prüfenden Fragen.
 */
function movedOn(frame: GrillingFrame, draft: GrillingDraft, unit: readonly string[]): GrillingDraft {
  const order = new Map(frame.steps.map((step, index) => [step.id, index]))
  const last = Math.max(...unit.map((id) => order.get(id) ?? -1))
  const { units, states } = roundOf(frame, draft)
  const next = units.find(
    (each) => (order.get(each[0] ?? '') ?? -1) > last && each.some((id) => states[id] !== 'confirmed')
  )
  const { step: _step, overview: _overview, ...rest } = draft
  return next?.[0] === undefined ? { ...rest, overview: true } : { ...rest, step: next[0] }
}

/** „Weiter“: Jede Pflichtfrage der Einheit braucht eine Antwort; die beantworteten gelten dann als bestätigt. */
function confirmedUnit(frame: GrillingFrame, draft: GrillingDraft, unit: readonly string[]): GrillingDraft | undefined {
  const usable = (id: string) => {
    const entry = entryOf(draft, id)
    return entry.text !== undefined || (entry.option !== undefined && offersOption(stepOf(frame, id), entry.option))
  }
  if (unit.some((id) => stepOf(frame, id)?.optional !== true && !usable(id))) return undefined
  const done = unit.filter(usable)
  const view = confirmAnswers(modelOf(frame), viewOf(draft), done)
  const next = { ...draft, branches: view.branches, skipped: draft.skipped.filter((id) => !done.includes(id)) }
  return movedOn(frame, next, unit)
}

/**
 * Die aktiven Fragen, deren Antwort die Sammelwahl ersetzen würde: mit Empfehlung, nicht veraltet und mit einer
 * anderen Antwort (andere Option oder eigener Text). Davor warnt die Übersicht.
 */
export function replacedByRecommended(frame: GrillingFrame, draft: GrillingDraft): string[] {
  const round = roundOf(frame, draft)
  return targetsOf(frame, round).filter((id) => {
    const entry = entryOf(draft, id)
    const step = stepOf(frame, id)
    return entry.text !== undefined || (entry.option !== undefined && entry.option !== step?.recommendedId)
  })
}

/** Die Fragen der Sammelwahl: aktiv, mit Empfehlung, nicht veraltet. */
const targetsOf = (frame: GrillingFrame, round: GrillingRound): string[] =>
  round.active.filter((id) => stepOf(frame, id)?.recommendedId !== undefined && round.states[id] !== 'stale')

/** Übernimmt die Empfehlungen der gerade aktiven Fragen und bestätigt sie; neu freigeschaltete Fragen nicht. */
function recommendedTaken(frame: GrillingFrame, draft: GrillingDraft): GrillingDraft {
  const targets = targetsOf(frame, roundOf(frame, draft))
  let next = draft
  for (const id of targets) {
    const optionId = stepOf(frame, id)?.recommendedId
    if (optionId !== undefined) next = answered(frame, next, id, { option: optionId })
  }
  const view = confirmAnswers(modelOf(frame), viewOf(next), targets)
  return { ...next, branches: reconcileBranches(modelOf(frame), view).branches }
}

/** Ein lokaler Schritt auf dem Entwurf; `undefined`, wenn er nicht passt (fremde oder inaktive Frage, fremde Option). */
export function applyGrillingOp(frame: GrillingFrame, draft: GrillingDraft, op: GrillingOp): GrillingDraft | undefined {
  if (op.op === 'overview') return { ...draft, overview: true }
  if (op.op === 'recommended') return recommendedTaken(frame, draft)
  if (!isActive(frame, draft, op.stepId)) return undefined
  const unit = unitOf(frame, draft, op.stepId) ?? [op.stepId]
  switch (op.op) {
    case 'choose':
      return offersOption(stepOf(frame, op.stepId), op.optionId)
        ? answered(frame, draft, op.stepId, { option: op.optionId })
        : undefined
    case 'own':
      return answered(frame, draft, op.stepId, { text: op.text })
    case 'comment':
      return commented(draft, op.stepId, op.text)
    case 'next':
      return confirmedUnit(frame, draft, unit)
    case 'skip': {
      const open = unit.filter((id) => roundOf(frame, draft).states[id] !== 'confirmed')
      return movedOn(frame, { ...draft, skipped: [...new Set([...draft.skipped, ...open])] }, unit)
    }
    case 'show': {
      const { overview: _overview, ...rest } = draft
      return { ...rest, step: unit[0] ?? op.stepId }
    }
  }
}
