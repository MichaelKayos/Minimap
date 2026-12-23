/**
 * Eine Rückfrage zu einem Schritt der Fragerunde (agent-driven-interactions/15, fuehrung.md „fehlende Information
 * recherchieren“): ein notwendiger Zwischenversand an die Session. Er trägt nur die ID des Schritts; Entwurf,
 * Antworten und Kommentare bleiben lokal. Erst die Bestätigung im Baustein, die Empfänger und Umfang nennt, sendet
 * ihn. Die Frage bleibt offen.
 */
import type { InteractionEventId } from '../ids'
import type { Interaction } from '../interaction'
import { refuse, type Refusal } from '../reasons'
import { GRILLING_RESEARCH } from './grilling'
import { stepOf } from './grilling-steps'
import { quickFrameOf } from './read'

/** Eine Rückfrage im Rahmen, mit der Fassung, die der Nutzer gesehen hat. */
export interface FrameResearch {
  version: number
  eventId: InteractionEventId
  stepId: string
}

/**
 * Die Übermittlung `request` mit `action: research` und `data: {stepId}`; ein Schritt, den die Runde nicht hat, ist
 * `invalid_input`. Eine schon bekannte `eventId` ergibt die gespeicherte Übermittlung (Doppelklick).
 */
export function researchSubmission(
  interaction: Interaction,
  { version, eventId, stepId }: FrameResearch
): { submission: Record<string, unknown> } | Refusal<'invalid_input'> {
  const known = interaction.events.find((event) => event.eventId === eventId)
  if (known)
    return { submission: { eventId: known.eventId, version: known.version, kind: known.kind, payload: known.payload } }
  const frame = quickFrameOf(interaction.content, interaction.schema)?.grilling
  if (!frame || !stepOf(frame, stepId)) return refuse('invalid_input', '/stepId')
  return { submission: { eventId, version, kind: 'request', payload: { action: GRILLING_RESEARCH, data: { stepId } } } }
}
