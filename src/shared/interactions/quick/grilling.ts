/**
 * Kurztyp `grilling`: eine Fragerunde mit Empfehlungen (agent-driven-interactions/15, fuehrung.md „Grilling“, E1,
 * specs/mcp/quick.mjs). Der Agent nennt Schritte mit stabilen IDs (`grilling-steps.ts`); eine Bedingung `when`
 * verweist auf einen früheren Schritt und eine seiner Optionen. Der Baustein im App-Rahmen führt durch eine Frage
 * oder eng gekoppelte Gruppe und zeigt die Übersicht auf demselben lokalen Entwurf (`grilling-round.ts`).
 *
 * Die Antwort ist `answers[{stepId, optionId|text, comment?}]`: nur aktive, bestätigte Antworten, eigener Text als
 * `text` zur Klärung, nie als Auswahl gedeutet. Gesendet wird nur eine vollständige Runde. Eine Rückfrage zu einem
 * Schritt geht als `request` mit `action: research` und `data: {stepId}` (`grillingResearch`), ohne Entwurf.
 */
import * as v from 'valibot'
import { isRecord } from '../../util/as-object'
import { filledText, localIdSchema } from '../ids'
import { resolveActive } from '../question-model'
import { breach, inputBreach } from '../reasons'
import { firstRepeat } from './choice'
import type { ComposeValues } from './compose-tree'
import { grillingDraftSchema, roundOf, type GrillingAnswer } from './grilling-round'
import {
  grillingDocumentSchema,
  grillingStepsSchema,
  modelOf,
  offersOption,
  stepOf,
  type GrillingFrame
} from './grilling-steps'
import type { QuickType } from './quick-type'

const grillingContent = v.strictObject({
  type: v.literal('grilling'),
  title: v.exactOptional(filledText(200)),
  steps: grillingStepsSchema,
  /** Die Feature-Spezifikation für die Übernahme nach dem Senden (Ticket 16). */
  document: v.exactOptional(grillingDocumentSchema)
})

type GrillingContent = v.InferOutput<typeof grillingContent>

/** So lang ist ein Titel höchstens (`createFrameSchema`); eine längere Frage kürzt der Titel. */
const TITLE_MAX = 200

/** Die Aktion einer Rückfrage zu einem Schritt im Ereignis `request`. */
export const GRILLING_RESEARCH = 'research'

const frameOf = (content: GrillingContent): GrillingFrame => ({
  ...(content.title !== undefined && { title: content.title }),
  steps: content.steps,
  ...(content.document && { document: content.document })
})

/** Die erste Regelverletzung der Schritte, mit Pfad ab `/content`. */
function stepsProblem(content: GrillingContent) {
  const twice = firstRepeat(content.steps.map((step) => step.id))
  if (twice !== undefined) return breach(`/content/steps/${twice}/id`, 'unique_ids')
  for (const [index, step] of content.steps.entries()) {
    const at = `/content/steps/${index}`
    const option = firstRepeat(step.options.map((each) => each.id))
    if (option !== undefined) return breach(`${at}/options/${option}/id`, 'unique_ids')
    if (step.recommendedId !== undefined && !offersOption(step, step.recommendedId))
      return breach(`${at}/recommendedId`, 'known_option')
    const earlier = step.when && content.steps.slice(0, index).find((each) => each.id === step.when?.step)
    if (step.when && !earlier) return breach(`${at}/when/step`, 'earlier_step')
    if (step.when && !offersOption(earlier, step.when.equals)) return breach(`${at}/when/equals`, 'known_option')
  }
  return groupProblem(content)
}

/** Eine Gruppe steht zusammen: Ihre Schritte folgen ohne fremden Schritt dazwischen aufeinander. */
function groupProblem(content: GrillingContent) {
  const closed = new Set<string>()
  let open: string | undefined
  for (const [index, step] of content.steps.entries()) {
    if (step.group !== undefined && step.group !== open && closed.has(step.group))
      return breach(`/content/steps/${index}/group`, 'invalid_value')
    if (open !== undefined && open !== step.group) closed.add(open)
    open = step.group
  }
  return undefined
}

/** Die Antworten einer gesendeten Runde: je Schritt Option oder eigener Text, mit optionalem Kommentar. */
export const grillingAnswersSchema = v.pipe(
  v.array(
    v.union([
      v.strictObject({ stepId: localIdSchema, optionId: localIdSchema, comment: v.exactOptional(filledText(2_000)) }),
      v.strictObject({ stepId: localIdSchema, text: filledText(2_000), comment: v.exactOptional(filledText(2_000)) })
    ])
  ),
  v.maxLength(200)
)

const answerSchema = v.strictObject({ answers: grillingAnswersSchema })

/**
 * Eine Antwort von außen geprüft (ausführlicher v1-Weg): bekannte Schritte ohne Wiederholung, angebotene Optionen,
 * nur Schritte auf dem Pfad dieser Antworten und jede Pflichtfrage dort beantwortet.
 */
function answerProblem(content: GrillingContent, payload: unknown, base: string) {
  const read = v.safeParse(answerSchema, payload)
  if (!read.success) return inputBreach(read.issues, base)
  const answers = read.output.answers
  const twice = firstRepeat(answers.map((answer) => answer.stepId))
  if (twice !== undefined) return breach(`${base}/answers/${twice}/stepId`, 'unique_ids')
  for (const [index, answer] of answers.entries()) {
    const step = stepOf(content, answer.stepId)
    if (!step) return breach(`${base}/answers/${index}/stepId`, 'known_option')
    if ('optionId' in answer && !offersOption(step, answer.optionId))
      return breach(`${base}/answers/${index}/optionId`, 'known_option')
  }
  const chosen = (id: string) => answers.find((answer) => answer.stepId === id && 'optionId' in answer)
  const { active } = resolveActive(modelOf(content), (id) => {
    const answer = chosen(id)
    return answer && 'optionId' in answer ? answer.optionId : undefined
  })
  const off = answers.findIndex((answer) => !active.includes(answer.stepId))
  if (off >= 0) return breach(`${base}/answers/${off}/stepId`, 'invalid_value')
  const missing = content.steps.find(
    (step) => active.includes(step.id) && !step.optional && !answers.some((answer) => answer.stepId === step.id)
  )
  return missing ? breach(`${base}/answers`, 'required') : undefined
}

/** Die Antworten einer gesendeten Nutzlast (Ticket 16: Zusammenfassung und Übernahme); `undefined`, wenn sie keine ist. */
export function grillingAnswersOf(payload: unknown): GrillingAnswer[] | undefined {
  const read = v.safeParse(answerSchema, payload)
  return read.success ? read.output.answers : undefined
}

/** Die Werte je Schritt zu einer gesendeten Antwort, für die Vorschau nach dem Senden: Option oder eigener Text. */
function grillingValuesOf(answers: readonly GrillingAnswer[]): ComposeValues {
  return Object.fromEntries(
    answers.map((answer) => [answer.stepId, 'optionId' in answer ? answer.optionId : answer.text])
  )
}

export const grillingType: QuickType<'grilling', GrillingContent> = {
  type: 'grilling',
  content: grillingContent,
  rules: stepsProblem,
  title: (content) => (content.title ?? content.steps[0]?.question)?.trim().slice(0, TITLE_MAX),
  checkAnswer: (content, payload, base) => answerProblem(content, payload, base),
  fitsSchema: () => false,
  frame: (content) => ({
    question: { id: 'answers', ...(content.title !== undefined && { text: content.title }), options: [] },
    grilling: frameOf(content)
  }),
  answer(content, selection) {
    const draft = isRecord(selection) ? v.safeParse(grillingDraftSchema, selection['round']) : undefined
    if (!draft?.success) return undefined
    const round = roundOf(frameOf(content), draft.output)
    return round.complete ? { answers: round.answers } : undefined
  },
  valuesOf(content, payload) {
    const read = v.safeParse(answerSchema, payload)
    return read.success ? grillingValuesOf(read.output.answers) : undefined
  }
}
