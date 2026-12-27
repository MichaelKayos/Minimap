/**
 * Der Rückweg eines Kurztyps (agent-driven-interactions/42, Q89): Der Baustein
 * im App-Rahmen ist vertrauenswürdig und hat keinen Gast; die Auswahl, die er
 * zeigt, ist die Auswahl, die er sendet (`selection`, je Typ eigene Form, bei
 * choice `{ optionId }`). Daraus wird die Übermittlung für den Controller
 * (`submit`): `send` ergibt `answer` mit der Nutzlast des Kurztyps, geprüft am
 * eigenen Nutzschema, falls es eines gibt. `decline` und `own` gehen den Weg
 * der Custom-Seite (`submissionOf`) und wählen nie eine Option; dieselbe
 * `eventId` noch einmal ergibt die gespeicherte Übermittlung.
 */
import { checkAnswer } from '../answer-schema'
import { sameJson } from '../canonical-json'
import { submissionOf, type FrameSend, type LocalDraft } from '../frame'
import type { InteractionEventId } from '../ids'
import { isFinal, type Interaction } from '../interaction'
import { refuse } from '../reasons'
import { EMPTY_ROUND, roundOf } from './grilling-round'
import type { GrillingFrame } from './grilling-steps'
import { answersInValues } from './quick-type'
import { quickAnswerOf, quickFrameOf } from './read'

interface Shown {
  version: number
  eventId: InteractionEventId
}

/** Eine Aktion im Baustein eines Kurztyps für die gezeigte Fassung. */
export type QuickSend =
  | (Shown & { action: 'send'; selection: unknown })
  | (Shown & { action: 'decline' })
  | (Shown & { action: 'own'; text: string })

export function quickSubmissionOf(interaction: Interaction, send: QuickSend) {
  const known = interaction.events.some((event) => event.eventId === send.eventId)
  if (send.action !== 'send' || known) {
    const text = send.action === 'own' ? { text: send.text } : {}
    return submissionOf(
      interaction,
      { action: send.action, version: send.version, eventId: send.eventId, ...text },
      undefined
    )
  }
  if (interaction.state === 'expired') return refuse('expired')
  if (isFinal(interaction.state)) return refuse('closed')
  const payload = quickAnswerOf(interaction.content, send.selection, interaction.schema)
  if (!payload || (interaction.schema && checkAnswer(interaction.schema, payload)))
    return refuse('invalid_input', '/selection')
  return { submission: { eventId: send.eventId, version: send.version, kind: 'answer', payload } }
}

/**
 * Eine Aktion im App-Rahmen (`FrameSend`, Ticket 11) für den Baustein eines
 * Kurztyps oder eines Compose-Baums: wie bei der Custom-Seite wird nur die
 * Auswahl gesendet, die der Rahmen zeigte (`optionId`, bei Compose `values`);
 * weicht der lokale Entwurf inzwischen ab, ist das `conflict`. Dieselbe
 * `eventId` noch einmal ergibt die gespeicherte Übermittlung.
 */
export function quickFrameSubmission(interaction: Interaction, send: FrameSend, draft: LocalDraft | undefined) {
  const shown = { version: send.version, eventId: send.eventId }
  if (send.action === 'decline') return quickSubmissionOf(interaction, { ...shown, action: 'decline' })
  if (send.action === 'own') return quickSubmissionOf(interaction, { ...shown, action: 'own', text: send.text ?? '' })
  const frame = quickFrameOf(interaction.content, interaction.schema)
  if (frame?.grilling) return grillingSubmission(interaction, send, frame.grilling, draft)
  const compose = frame !== undefined && answersInValues(frame)
  const known = interaction.events.some((event) => event.eventId === send.eventId)
  const field = compose ? 'values' : 'optionId'
  if (!known && !isFinal(interaction.state)) {
    if (send[field] === undefined) return refuse('invalid_input', `/${field}`)
    if (!sameJson(send[field], draft?.[field])) return refuse('conflict', `/${field}`)
  }
  const selection = compose ? { values: send.values } : { optionId: send.optionId }
  return quickSubmissionOf(interaction, { ...shown, action: 'send', selection })
}

/**
 * Senden einer Fragerunde (Ticket 15): Gesendet wird nur, was die Vorschau zeigte (`answers`, nur aktive und
 * bestätigte Antworten); weicht der Entwurf inzwischen ab, ist das `conflict`. Eine unvollständige Runde ergibt
 * keine Nutzlast (`invalid_input` an `/selection`).
 */
function grillingSubmission(
  interaction: Interaction,
  send: FrameSend,
  frame: GrillingFrame,
  draft: LocalDraft | undefined
) {
  const shown = { version: send.version, eventId: send.eventId }
  const round = draft?.round ?? EMPTY_ROUND
  const known = interaction.events.some((event) => event.eventId === send.eventId)
  if (!known && !isFinal(interaction.state)) {
    if (send.answers === undefined) return refuse('invalid_input', '/answers')
    if (!sameJson(send.answers, roundOf(frame, round).answers)) return refuse('conflict', '/answers')
  }
  return quickSubmissionOf(interaction, { ...shown, action: 'send', selection: { round } })
}
