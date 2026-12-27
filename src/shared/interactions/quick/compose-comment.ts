/**
 * Ein ausdrücklicher Kommentar zu einer Zeile eines Datenknotens (agent-driven-interactions/37): Erst die Aktion
 * „Kommentar senden“ im Rahmen ergibt ein Ereignis `feedback` mit dem Anker der gewählten Zeile
 * (`<Knoten-ID>/<Zeilen-ID>`, `dataAnchor`) und dem Text. Wählen, Sortieren und Fokus bleiben Ansicht. Die Frage
 * bleibt offen; ob sie noch Rückmeldungen annimmt (Fassung, Ablauf, Zweck), prüft der Controller.
 */
import { annotationLimit } from '../annotation-limit'
import type { InteractionEventId } from '../ids'
import type { Interaction } from '../interaction'
import { refuse, type Refusal } from '../reasons'
import { dataAnchor } from './compose-data'
import type { ComposeNode } from './compose-tree'
import { quickFrameOf } from './read'

/** Ein Kommentar im Rahmen, mit der Fassung, die der Nutzer gesehen hat. */
export interface FrameComment {
  version: number
  eventId: InteractionEventId
  anchor: string
  comment: string
}

/** Ob ein Anker eine Zeile eines Datenknotens im Baum nennt. */
export const anchorKnown = (nodes: readonly ComposeNode[], anchor: string): boolean =>
  nodes.some((node) => node.kind === 'data' && node.rows.some((row) => dataAnchor(node.id, row.rowId) === anchor))

/**
 * Die Übermittlung `feedback` für einen Kommentar; ein Anker, den der gezeigte Baum nicht kennt, ist
 * `invalid_input`. Eine schon bekannte `eventId` ergibt die gespeicherte Übermittlung (Doppelklick).
 */
export function commentSubmission(
  interaction: Interaction,
  { version, eventId, anchor, comment }: FrameComment
): { submission: Record<string, unknown> } | Refusal<'invalid_input' | 'limit_exceeded'> {
  const known = interaction.events.find((event) => event.eventId === eventId)
  // Derselbe Klick noch einmal: die gespeicherte Übermittlung, `submitResponse` erkennt die Wiederholung.
  if (known)
    return { submission: { eventId: known.eventId, version: known.version, kind: known.kind, payload: known.payload } }
  const nodes = quickFrameOf(interaction.content, interaction.schema)?.compose ?? []
  if (!anchorKnown(nodes, anchor)) return refuse('invalid_input', '/anchor')
  const limit = annotationLimit(interaction, eventId)
  if (limit) return limit
  return { submission: { eventId, version, kind: 'feedback', payload: { anchor, comment } } }
}
