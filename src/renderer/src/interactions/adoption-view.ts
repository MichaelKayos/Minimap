/**
 * Was die Zusammenfassung einer Fragerunde und ihre Übernahme im App-Rahmen ableiten (agent-driven-interactions/16):
 * die Zeilen je Gruppe als Wörter und das Wort zu einem Grund. Rein; die Gruppen rechnet `grilling-summary.ts`.
 */
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import type { InteractionRefusalReason } from '../../../shared/contract/interactions'
import type { GrillingAnswer } from '../../../shared/interactions/quick/grilling-round'
import { stepOf, type GrillingFrame } from '../../../shared/interactions/quick/grilling-steps'
import {
  grillingSummaryOf,
  SUMMARY_GROUPS,
  type SummaryGroup
} from '../../../shared/interactions/quick/grilling-summary'
import { answerWordOf, stepName } from './grilling-view'

/** Eine Zeile der Zusammenfassung: Name, Antwort als Wort, bei einer Abweichung die Empfehlung, Kommentar. */
interface SummaryRow {
  stepId: string
  name: string
  answer?: string
  recommended?: string
  comment?: string
}

/** Eine nicht leere Gruppe mit Titel und Zeilen. */
interface SummarySection {
  group: SummaryGroup
  title: string
  rows: SummaryRow[]
}

function rowOf(frame: GrillingFrame, stepId: string, answer: GrillingAnswer | undefined, words: InteractionMessages) {
  const step = stepOf(frame, stepId)
  const row: SummaryRow = { stepId, name: stepName(step, stepId) }
  if (!answer) return row
  const entry = 'optionId' in answer ? { option: answer.optionId } : { text: answer.text }
  const value = answerWordOf(step, entry, words)
  const recommended = step?.options.find((option) => option.id === step.recommendedId)?.label
  const deviates = recommended !== undefined && !('optionId' in answer && answer.optionId === step?.recommendedId)
  return {
    ...row,
    ...(value !== undefined && { answer: value }),
    ...(deviates && { recommended: words.adoption.recommended(recommended) }),
    ...(answer.comment !== undefined && { comment: words.grilling.commentValue(answer.comment) })
  }
}

/** Die Gruppen der Zusammenfassung in fester Reihenfolge; leere fallen weg. */
export function summarySectionsOf(
  frame: GrillingFrame,
  answers: readonly GrillingAnswer[],
  words: InteractionMessages
): SummarySection[] {
  const summary = grillingSummaryOf(frame, answers)
  return SUMMARY_GROUPS.filter((group) => summary[group].length > 0).map((group) => ({
    group,
    title: words.adoption.groups[group],
    rows: summary[group].map((entry) => rowOf(frame, entry.stepId, entry.answer, words))
  }))
}

/**
 * Was eine Übernahme gerade aufhält: ein Grund des Vertrags, die geänderte Datei oder ein Modell, das seit der
 * Entscheidung eine neuere Fassung hat (Ticket 53).
 */
export type AdoptionProblem = InteractionRefusalReason | 'changed' | 'model'

/** Das Problem zu einem abgewiesenen Aufruf: ein veralteter Modellstand (`conflict` an `/model`) eigens. */
export const adoptionProblemOf = (refused: { reason: InteractionRefusalReason; path?: string }): AdoptionProblem =>
  refused.reason === 'conflict' && refused.path === '/model' ? 'model' : refused.reason

/** Das Wort zu einem Problem der Übernahme; ein Grund ohne eigenes Wort heißt allgemein „nicht möglich“. */
export function adoptionProblemWord(problem: AdoptionProblem, words: InteractionMessages): string {
  const failed = words.adoption.failed
  if (problem === 'changed') return words.adoption.changed
  if (problem === 'model') return words.adr.modelChanged
  if (problem === 'unauthorized' || problem === 'unsupported' || problem === 'unavailable' || problem === 'conflict')
    return failed[problem]
  return failed.other
}
