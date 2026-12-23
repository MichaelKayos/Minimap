/**
 * Die Wörter des App-Rahmens der Interaktionsseiten (agent-driven-interactions/04):
 * der Status einer Frage, ihre Reihenfolge in der Liste, die Antwortvorschau mit
 * den technischen Daten und warum eine Aktion nicht ankam.
 */
import type { InteractionRefusalReason } from '../../../shared/contract/interactions'
import type { Failure } from '../../../shared/failure'
import { shownInFrame, type FrameItem } from '../../../shared/interactions/frame'
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'
import { stylePayloadOf } from '../../../shared/interactions/quick/style'
import { blockPayloadOf } from '../../../shared/interactions/quick/tree-payload'
import { componentPayloadOf } from '../../../shared/interactions/quick/component'
import { accessPreviewOf, isAccessBlock } from './access-matrix-view'
import { apiPreviewOf, isApiBlock } from './api-view'
import { composePreviewOf } from './compose-view'
import { databasePreviewOf, isDatabaseBlock } from './database-view'
import { roundPreviewOf, roundViewOf } from './grilling-view'
import { failurePreviewOf, isFailureBlock } from './failure-view'
import { impactPreviewOf, isImpactBlock } from './impact-view'
import { isPlanBlock, planPreviewOf } from './plan-view'
import { isReviewBlock, reviewPreviewOf } from './review-view'

export { hasDraft } from './compose-view'

/**
 * Warum eine Aktion nicht ankam: ein Grund aus dem Vertrag, oder der Fehler mit seiner
 * Art, wenn die Anfrage selbst scheiterte (`readableFailure`; ohne Art mit dem allgemeinen Satz).
 */
export type SendProblem = InteractionRefusalReason | Failure

/** Das Statuswort einer Frage: die Zustellung einer gesendeten Antwort, sonst (und immer bei Ablauf) der Zustand. */
export const statusWordOf = (item: FrameItem, words: InteractionMessages): string =>
  item.sent && item.state !== 'expired' ? words.delivery[item.sent.delivery] : words.state[item.state]

/**
 * Ob die Frage auf den Nutzer wartet: offen und zu dieser Fassung noch ohne Antwort.
 * Nur sie zählen als offen (bedienung.md); eine abgegebene Antwort zählt nicht mehr.
 */
export const awaitsUser = (item: FrameItem): boolean => item.state === 'pending' && !item.sent

/** Rang in der Liste: wartende Fragen, dann Antworten mit ausstehender Zustellung, dann der Rest. */
const rankOf = (item: FrameItem): number => (awaitsUser(item) ? 0 : shownInFrame(item) ? 1 : 2)

/** Vergleich für `sort`: offene Fragen zuerst (bedienung.md); gleicher Rang behält seine Reihenfolge. */
export const byUrgency = (a: FrameItem, b: FrameItem): number => rankOf(a) - rankOf(b)

/** Die Vorschau von Werten je Blatt: Tagesplanung, Auftragsrahmen (Ticket 43), Matrix und Sammelreview (Ticket 44) mit eigenen Wörtern. */
function valuesPreviewOf(item: FrameItem, words: InteractionMessages, values = item.values): string | undefined {
  // Die Fragerunde (Ticket 15): ihre bestätigten Antworten, nach dem Senden die Werte je Schritt.
  if (item.grilling) return roundPreviewOf(item, words, values)
  // Ticket 56: nur die Werte der gewählten Strategie, wie in der Antwort.
  if (isFailureBlock(item)) return failurePreviewOf(item, words, values)
  if (isPlanBlock(item)) return planPreviewOf(item, words, values)
  if (isReviewBlock(item)) return reviewPreviewOf(item, words, values)
  // Ticket 54: Weg, alle Änderungs-IDs und Hinweis wie in der Antwort.
  if (isApiBlock(item)) return apiPreviewOf(item, words, values)
  // Ticket 55: Tabelle, Spalte, Typ, Pflicht und der Füllwert wie in der Antwort.
  if (isDatabaseBlock(item)) return databasePreviewOf(item, words, values)
  // Ticket 58: Ausgangspunkt und nur die erreichbaren Prüfbereiche wie in der Antwort.
  if (isImpactBlock(item)) return impactPreviewOf(item, words, values)
  // Ticket 57: die Stufen gezählt und die Begründung wie in der Antwort.
  if (isAccessBlock(item)) return accessPreviewOf(item, words, values)
  return composePreviewOf(item, words, values)
}

/**
 * Die Option, die eine Einzelwahl gewählt zeigt: der Entwurf; nach dem Senden die gesendete Option, nach
 * Ablehnung oder eigener Antwort keine. Ohne gesendete Antwort (etwa abgelaufen) bleibt der Entwurf stehen; ist die
 * Frage noch offen, geht ein neuer Entwurf vor.
 */
export function shownOptionOf(item: FrameItem): string | undefined {
  if (!item.sent) return item.draft
  const sent = item.sent.kind === 'answer' ? item.sent.optionId : undefined
  return item.state === 'pending' ? (item.draft ?? sent) : sent
}

const labelOf = (item: FrameItem, optionId: string | undefined): string | undefined =>
  item.question.options.find((option) => option.id === optionId)?.label

function sentLabelOf(item: FrameItem, words: InteractionMessages): string {
  const sent = item.sent
  if (sent?.kind === 'declined') return words.state.declined
  if (sent?.kind === 'custom_answer') return sent.text ?? ''
  if (sent?.values) return valuesPreviewOf(item, words, sent.values) ?? ''
  return labelOf(item, sent?.optionId) ?? ''
}

/** Eine Zeile der Antwortvorschau mit dem Merkmal für Tests. */
interface PreviewLine {
  test: 'draft' | 'sent-answer' | 'own'
  text: string
}

/**
 * Die Antwortvorschau im Fuß. Beim Schreiben (`own` gesetzt) ersetzt der eigene Text die
 * strukturierte Auswahl (bedienung.md); sonst der Entwurf einer offenen Frage, dann die
 * gesendete Antwort mit ihrer Zustellung, zuletzt „Keine Auswahl“.
 */
export function previewOf(item: FrameItem, words: InteractionMessages, own?: string): PreviewLine {
  if (own !== undefined) return { test: 'own', text: own.trim() || words.noSelection }
  const open = item.state === 'pending'
  const composed = open ? valuesPreviewOf(item, words) : undefined
  if (composed) return { test: 'draft', text: composed }
  if (open && item.draft) return { test: 'draft', text: labelOf(item, item.draft) ?? words.noSelection }
  if (item.sent)
    return { test: 'sent-answer', text: words.sentAnswer(sentLabelOf(item, words), words.delivery[item.sent.delivery]) }
  return { test: 'draft', text: labelOf(item, item.draft) ?? words.noSelection }
}

/** Was ein Stil, eine eigene Komponente (Ticket 60) oder ein Compose-Baum aus den Werten sendet. */
function composedPayloadOf(item: FrameItem) {
  if (item.style) return stylePayloadOf(item.style, item.values)
  const nodes = item.compose ?? []
  const values = item.values ?? {}
  return item.component ? componentPayloadOf(item.component, nodes, values) : blockPayloadOf(item.block, nodes, values)
}

/**
 * Die technischen Daten der Vorschau: was die Hauptaktion schicken würde, beim Schreiben die
 * eigene Antwort. `undefined`, wenn es nichts zu senden gibt.
 */
export function technicalOf(item: FrameItem, own?: string): string | undefined {
  const base = { version: item.version }
  const round = roundViewOf(item)?.round
  if (round && own === undefined)
    return round.complete
      ? JSON.stringify({ kind: 'answer', ...base, payload: { answers: round.answers } }, null, 2)
      : undefined
  if (own !== undefined) {
    const text = own.trim()
    return text ? JSON.stringify({ kind: 'custom_answer', ...base, payload: { text } }, null, 2) : undefined
  }
  if (item.style || item.compose) {
    const payload = composedPayloadOf(item)
    return payload && JSON.stringify({ kind: 'answer', ...base, payload }, null, 2)
  }
  if (!item.draft) return undefined
  return JSON.stringify({ kind: 'answer', ...base, payload: { [item.question.id]: item.draft } }, null, 2)
}

/** Die Folgeaktion, die der Gast vorschlägt, als Vorschau: Aktion und Felder; `undefined` ohne Vorschlag. */
export function requestWordOf(item: FrameItem, words: InteractionMessages): string | undefined {
  const proposal = item.proposal
  if (!proposal) return undefined
  const fields = Object.entries(proposal.data).map(([name, value]) => words.field(name, String(value)))
  return words.listed([proposal.action, ...fields])
}

/** Das Wort zu einem gescheiterten Versand; Gründe ohne eigenes Wort heißen nur „Nicht gesendet“. */
export function problemWordOf(problem: SendProblem, words: InteractionMessages): string {
  if (typeof problem !== 'string') return words.notSentBecause(problem.message)
  const reasons: Partial<Record<InteractionRefusalReason, string>> = {
    expired: words.state.expired,
    conflict: words.outdated,
    unauthorized: words.elsewhere,
    limit_exceeded: words.limitReached
  }
  const reason = reasons[problem]
  return reason ? words.notSentBecause(reason) : words.notSent
}
