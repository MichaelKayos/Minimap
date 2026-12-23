/**
 * Was die Fragerunde im App-Rahmen ableitet (agent-driven-interactions/15): den Stand aus Schritten und Entwurf,
 * Namen und Antworten als Wörter, die Einheit für „Zurück“ und die Vorschau der Antworten. Rein; alles Fachliche
 * rechnet `grilling-round.ts`.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { FrameItem } from '../../../shared/interactions/frame'
import type { ComposeValues } from '../../../shared/interactions/quick/compose-tree'
import {
  EMPTY_ROUND,
  entryOf,
  roundOf,
  type GrillingAnswer,
  type GrillingDraft,
  type GrillingRound,
  type StepEntry
} from '../../../shared/interactions/quick/grilling-round'
import { stepOf, type GrillingFrame, type GrillingStep } from '../../../shared/interactions/quick/grilling-steps'

/** Die Runde einer Frage im Rahmen: Schritte, Entwurf (ohne einen die leere Runde) und ihr Stand. */
export interface RoundView {
  frame: GrillingFrame
  draft: GrillingDraft
  round: GrillingRound
}

export function roundViewOf(item: FrameItem): RoundView | undefined {
  if (!item.grilling) return undefined
  const draft = item.round ?? EMPTY_ROUND
  return { frame: item.grilling, draft, round: roundOf(item.grilling, draft) }
}

/** Der kurze Name eines Schritts: sein Label, sonst die Frage. */
export const stepName = (step: GrillingStep | undefined, id: string): string => step?.label ?? step?.question ?? id

/** Die Antwort eines Schritts als Wort: die Beschriftung der Option, der eigene Text, sonst nichts. */
export function answerWordOf(
  step: GrillingStep | undefined,
  entry: StepEntry,
  words: InteractionMessages
): string | undefined {
  if (entry.text !== undefined) return words.grilling.ownValue(entry.text)
  return step?.options.find((option) => option.id === entry.option)?.label
}

/** Die Folge einer gewählten Option (ihre Beschreibung), für die Übersicht. */
export const consequenceOf = (step: GrillingStep | undefined, entry: StepEntry): string | undefined =>
  step?.options.find((option) => option.id === entry.option)?.description

/** Die Einheit vor der gezeigten; `undefined` bei der ersten und in der Übersicht. */
export function previousUnit(round: GrillingRound): string[] | undefined {
  const current = round.current
  const index = current ? round.units.findIndex((unit) => unit[0] === current[0]) : -1
  return index > 0 ? round.units[index - 1] : undefined
}

/** Die Antworten zu gesendeten Werten je Schritt: eine angebotene Option, sonst eigener Text. */
export function answersOfValues(frame: GrillingFrame, values: ComposeValues): GrillingAnswer[] {
  return frame.steps.flatMap((step): GrillingAnswer[] => {
    const value = values[step.id]
    if (typeof value !== 'string') return []
    return step.options.some((option) => option.id === value)
      ? [{ stepId: step.id, optionId: value }]
      : [{ stepId: step.id, text: value }]
  })
}

/** Die Vorschau der Antworten: Name und Antwort je Schritt, mit Kommentar; ohne Antworten keine. */
function grillingPreviewOf(
  frame: GrillingFrame,
  words: InteractionMessages,
  answers: readonly GrillingAnswer[]
): string | undefined {
  if (answers.length === 0) return undefined
  const parts = answers.map((answer) => {
    const step = stepOf(frame, answer.stepId)
    const entry = 'optionId' in answer ? { option: answer.optionId } : { text: answer.text }
    const value = answerWordOf(step, entry, words) ?? ''
    const comment = answer.comment === undefined ? '' : ` (${words.grilling.commentValue(answer.comment)})`
    return words.field(stepName(step, answer.stepId), value + comment)
  })
  return words.listed(parts)
}

/** Die Vorschau einer Frage im Rahmen: gesendete Werte, sonst die bestätigten Antworten des Entwurfs. */
export function roundPreviewOf(
  item: FrameItem,
  words: InteractionMessages,
  values: ComposeValues | undefined
): string | undefined {
  const view = roundViewOf(item)
  if (!view) return undefined
  // Die gesendeten Werte kommen als `item.sent.values` herein: dann zählen die Antworten mit Kommentaren.
  const sent = values && values === item.sent?.values ? item.sent.answers : undefined
  return grillingPreviewOf(
    view.frame,
    words,
    sent ?? (values ? answersOfValues(view.frame, values) : view.round.answers)
  )
}

/** Die gesendeten Antworten einer Frage: mit Kommentaren, wie sie gingen; ältere Stände nur aus den Werten. */
export function sentAnswersOf(item: FrameItem): GrillingAnswer[] | undefined {
  if (item.sent?.kind !== 'answer' || !item.grilling) return undefined
  if (item.sent.answers) return item.sent.answers
  return item.sent.values && answersOfValues(item.grilling, item.sent.values)
}

/** Antwort und Kommentar eines Schritts im Entwurf. */
export const entryIn = (view: RoundView, id: string): StepEntry => entryOf(view.draft, id)
