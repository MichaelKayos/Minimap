/**
 * Die Zusammenfassung einer Fragerunde (agent-driven-interactions/16, fuehrung.md „Grilling“, leselast.md Punkt 6)
 * und ihr Abschnitt für die Feature-Spezifikation. Rein; dieselbe Rechnung für die Übersicht vor dem Senden, die
 * Ansicht nach dem Senden und den Abschnitt, den die App nach der Änderungsvorschau schreibt.
 *
 * Gruppen, je in Reihenfolge der Schritte und nur auf dem aktiven Pfad der Antworten:
 * - `assumed` (Annahmen): Die Antwort ist die Empfehlung des Agenten.
 * - `deviated` (Abweichungen): Es gab eine Empfehlung, die Antwort ist eine andere Option oder eigener Text; eigener
 *   Text ohne Empfehlung zählt auch hierher, weil er zur Klärung an den Agenten geht.
 * - `decided` (Entschieden): eine Option zu einer Frage ohne Empfehlung.
 * - `open` (Offene Punkte): aktive Fragen ohne Antwort, etwa eine übersprungene freiwillige.
 * Eine Antwort auf einem inaktiven Zweig fällt weg, samt Kommentar.
 */
import { plainLine } from '../document-section'
import { resolveActive } from '../question-model'
import type { GrillingAnswer } from './grilling-round'
import { modelOf, stepOf, type GrillingFrame, type GrillingStep } from './grilling-steps'

export const SUMMARY_GROUPS = ['assumed', 'deviated', 'decided', 'open'] as const
export type SummaryGroup = (typeof SUMMARY_GROUPS)[number]

/** Eine Zeile der Zusammenfassung: der Schritt und, außer bei offenen Punkten, seine Antwort. */
interface SummaryEntry {
  stepId: string
  answer?: GrillingAnswer
}

type GrillingSummary = Record<SummaryGroup, SummaryEntry[]>

function groupOf(step: GrillingStep, answer: GrillingAnswer): SummaryGroup {
  if ('text' in answer) return 'deviated'
  if (step.recommendedId === undefined) return 'decided'
  return answer.optionId === step.recommendedId ? 'assumed' : 'deviated'
}

/** Ordnet die Antworten einer Runde den Gruppen zu; nur Schritte auf dem aktiven Pfad zählen. */
export function grillingSummaryOf(
  frame: Pick<GrillingFrame, 'steps'>,
  answers: readonly GrillingAnswer[]
): GrillingSummary {
  const answerOf = (id: string) => answers.find((answer) => answer.stepId === id)
  const { active } = resolveActive(modelOf(frame), (id) => {
    const answer = answerOf(id)
    return answer && 'optionId' in answer ? answer.optionId : undefined
  })
  const summary: GrillingSummary = { assumed: [], deviated: [], decided: [], open: [] }
  for (const step of frame.steps) {
    if (!active.includes(step.id)) continue
    const answer = answerOf(step.id)
    if (answer) summary[groupOf(step, answer)].push({ stepId: step.id, answer })
    else summary.open.push({ stepId: step.id })
  }
  return summary
}

/** Die Wörter des Abschnitts, aus dem Katalog (`interactions.adoption`). */
export interface RecordWords {
  heading: string
  groups: Record<SummaryGroup, string>
  own(text: string): string
  recommended(label: string): string
  comment(text: string): string
}

const nameOf = (step: GrillingStep | undefined, id: string): string => step?.label ?? step?.question ?? id
const labelOf = (step: GrillingStep | undefined, optionId: string | undefined): string | undefined =>
  step?.options.find((option) => option.id === optionId)?.label

/** Eine Zeile der Liste: Name, Antwort, bei einer Abweichung die Empfehlung, und der Kommentar. */
function lineOf(frame: Pick<GrillingFrame, 'steps'>, entry: SummaryEntry, words: RecordWords): string {
  const step = stepOf(frame, entry.stepId)
  const name = plainLine(nameOf(step, entry.stepId))
  const answer = entry.answer
  if (!answer) return `- ${name}`
  const value = 'text' in answer ? words.own(answer.text) : (labelOf(step, answer.optionId) ?? answer.optionId)
  const recommended = labelOf(step, step?.recommendedId)
  const deviates = recommended !== undefined && !('optionId' in answer && answer.optionId === step?.recommendedId)
  const parts = [
    `${name}: ${value}`,
    ...(deviates ? [words.recommended(recommended)] : []),
    ...(answer.comment === undefined ? [] : [words.comment(answer.comment)])
  ]
  return `- ${plainLine(parts.join(' · '))}`
}

/** Die Zeilen des Abschnitts: Überschrift, dann je nicht leerer Gruppe ihr Titel und ihre Liste. */
export function grillingRecordOf(
  frame: Pick<GrillingFrame, 'steps' | 'title'>,
  answers: readonly GrillingAnswer[],
  words: RecordWords
): string[] {
  const summary = grillingSummaryOf(frame, answers)
  const lines = [`## ${plainLine(frame.title ?? words.heading)}`]
  for (const group of SUMMARY_GROUPS) {
    if (summary[group].length === 0) continue
    lines.push('', `### ${words.groups[group]}`, '', ...summary[group].map((entry) => lineOf(frame, entry, words)))
  }
  return lines
}

/**
 * Die Werte einer Runde für eine Konfiguration (Ticket 38): je aktiver beantworteter Frage ihre Option als ID, eigener
 * Text als Text. Offene Fragen, Kommentare und Antworten auf einem inaktiven Zweig fehlen; Reihenfolge der Schritte.
 */
export function grillingValuesOf(
  frame: Pick<GrillingFrame, 'steps'>,
  answers: readonly GrillingAnswer[]
): Record<string, string> {
  const summary = grillingSummaryOf(frame, answers)
  const chosen = new Map<string, string>()
  for (const group of SUMMARY_GROUPS)
    for (const { stepId, answer } of summary[group])
      if (answer) chosen.set(stepId, 'optionId' in answer ? answer.optionId : answer.text)
  const values: Record<string, string> = {}
  for (const step of frame.steps) {
    const value = chosen.get(step.id)
    if (value !== undefined) values[step.id] = value
  }
  return values
}
