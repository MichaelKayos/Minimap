/**
 * Die Wörter des App-Rahmens der Interaktionsseiten (agent-driven-interactions/04):
 * der Status einer Frage, ihre Reihenfolge in der Liste, die Antwortvorschau mit
 * den technischen Daten und warum eine Aktion nicht ankam.
 */
import type { InteractionRefusalReason } from '../../../shared/contract/interactions'
import type { Failure } from '../../../shared/failure'
import { shownInFrame, type FrameItem } from '../../../shared/interactions/frame'
import type { InteractionMessages } from '../../../shared/i18n/de/interactions'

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

const labelOf = (item: FrameItem, optionId: string | undefined): string | undefined =>
  item.question.options.find((option) => option.id === optionId)?.label

function sentLabelOf(item: FrameItem, words: InteractionMessages): string {
  const sent = item.sent
  if (sent?.kind === 'declined') return words.state.declined
  if (sent?.kind === 'custom_answer') return sent.text ?? ''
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
  if (open && item.draft) return { test: 'draft', text: labelOf(item, item.draft) ?? words.noSelection }
  if (item.sent)
    return { test: 'sent-answer', text: words.sentAnswer(sentLabelOf(item, words), words.delivery[item.sent.delivery]) }
  return { test: 'draft', text: labelOf(item, item.draft) ?? words.noSelection }
}

/**
 * Die technischen Daten der Vorschau: was die Hauptaktion schicken würde, beim Schreiben die
 * eigene Antwort. `undefined`, wenn es nichts zu senden gibt.
 */
export function technicalOf(item: FrameItem, own?: string): string | undefined {
  const base = { version: item.version }
  if (own !== undefined) {
    const text = own.trim()
    return text ? JSON.stringify({ kind: 'custom_answer', ...base, payload: { text } }, null, 2) : undefined
  }
  if (!item.draft) return undefined
  return JSON.stringify({ kind: 'answer', ...base, payload: { [item.question.id]: item.draft } }, null, 2)
}

/** Das Wort zu einem gescheiterten Versand; Gründe ohne eigenes Wort heißen nur „Nicht gesendet“. */
export function problemWordOf(problem: SendProblem, words: InteractionMessages): string {
  if (typeof problem !== 'string') return words.notSentBecause(problem.message)
  const reasons: Partial<Record<InteractionRefusalReason, string>> = {
    expired: words.state.expired,
    conflict: words.outdated,
    unauthorized: words.elsewhere
  }
  const reason = reasons[problem]
  return reason ? words.notSentBecause(reason) : words.notSent
}
