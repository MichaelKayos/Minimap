/**
 * Die Übermittlung einer Aktion im App-Rahmen (agent-driven-interactions/04, 11, 17): ein Baustein über den
 * Rückweg seines Kurztyps (`quickFrameSubmission`), eine Custom-Seite über ihre Option (`submissionOf`).
 *
 * Steht im Entwurf noch ein Wert zur erneuten Prüfung (Ticket 17, `draft-carry.ts`), sendet „Senden“ nicht:
 * `conflict` an `/recheck`. Ablehnen und eigene Antwort bleiben möglich, ebenso die Wiederholung desselben Klicks.
 */
import { submissionOf, type FrameSend, type LocalDraft } from './frame'
import { frameQuestionOf } from './frame-question'
import type { Interaction } from './interaction'
import { quickFrameSubmission } from './quick/submission'
import { refuse } from './reasons'

export function frameSubmission(interaction: Interaction, send: FrameSend, draft: LocalDraft | undefined) {
  const repeated = interaction.events.some((event) => event.eventId === send.eventId)
  if (send.action === 'send' && !repeated && (draft?.recheck?.length ?? 0) > 0) return refuse('conflict', '/recheck')
  return frameQuestionOf(interaction)?.block !== undefined
    ? quickFrameSubmission(interaction, send, draft)
    : submissionOf(interaction, send, draft?.optionId)
}
