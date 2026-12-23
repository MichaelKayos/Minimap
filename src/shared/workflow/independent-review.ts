import * as v from 'valibot'
import { MAX_PROMPT } from '../contract/values'
import { LANGUAGES } from '../i18n'
import { textLimit } from '../prompts/catalogue'
import { catalogueTexts } from '../prompts/text-of'
import { PROMPT_TEXT_SPECS } from '../prompts/texts/ids'
import { identifier, nativeSessionId } from '../sessions/native-values'
import { latestReviewVerdict, type ReviewVerdict } from './review-verdict'
import type { Ticket } from './model'
const line = v.pipe(v.string(), v.nonEmpty(), v.maxLength(4000))
export const independentReport = v.object({
  sessionId: nativeSessionId,
  revision: identifier,
  verdict: v.object({ date: v.pipe(v.string(), v.isoDate()), verdict: v.picklist(['accept', 'return']), reason: line }),
  observations: v.pipe(v.array(line), v.nonEmpty(), v.maxLength(100)),
  unchecked: v.pipe(v.array(line), v.maxLength(100))
})
export const independentState = v.object({
  enabled: v.boolean(),
  state: v.picklist(['idle', 'running', 'complete', 'incomplete', 'unavailable', 'unsupported', 'stale']),
  head: v.nullable(v.string()),
  report: v.nullable(independentReport)
})
export type IndependentState = v.InferOutput<typeof independentState>
/** Das Ergebnis des Schalters: der gespeicherte Stand oder ein Grund. */
export const independentSwitch = v.union([
  v.strictObject({ enabled: v.boolean() }),
  v.strictObject({ reason: v.picklist(['unreadable', 'unsaved']) })
])
export type IndependentSwitch = v.InferOutput<typeof independentSwitch>

export function independentAccepted(state: IndependentState | undefined | null, head: string | null | undefined) {
  return (
    !!head &&
    state?.state === 'complete' &&
    state.head === head &&
    state.report?.verdict.verdict === 'accept' &&
    !state.report.unchecked.length
  )
}

/** Steht die Empfehlung schon als jüngstes Urteil im Ticket? Dann nicht ein zweites Mal übernehmen. */
export function independentAdopted(ticket: Pick<Ticket, 'comments'>, { date, verdict, reason }: ReviewVerdict) {
  const latest = latestReviewVerdict(ticket)
  return latest?.date === date && latest.verdict === verdict && latest.reason === reason.trim()
}

/**
 * Der längste Auftrag an die unabhängige Review (`review.independent` im Katalog der Prompttexte, cli-aufrufe/16): die
 * Grenze eines überschriebenen Texts und der eingesetzte Baustein `block.untrusted`, der gesperrt ist. Die
 * Urteilswörter bleiben deutsch und gesperrt: `latestReviewVerdict` liest nur sie.
 */
const longestTask =
  textLimit(PROMPT_TEXT_SPECS['review.independent']) +
  Math.max(...LANGUAGES.map((language) => catalogueTexts(language)('block.untrusted').length))

/** Der Platz für das Material: Auftrag, Zeilenumbruch und Umschlag (`revision`, leere `sources`) gehen ab. */
export const independentMaterialBudget = MAX_PROMPT - longestTask - 256
