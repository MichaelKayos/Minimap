/**
 * Die ausdrückliche Neuzuordnung einer Seite an einen anderen Empfänger (Q36, Q29,
 * architektur.md Speicher und Konflikte). Die Seite überlebt ihre Session;
 * wer sie neu zuordnet, nimmt dem bisherigen Empfänger das Antwortrecht.
 * Empfänger ist ein Principal in seiner Session (agent-driven-interactions/21):
 * Ein anderer Principal in derselben Session ist ein anderer Empfänger.
 *
 * Kein alter Auftrag geht stillschweigend über: Der neue Besitzer liest erst
 * ab `handedOverAt`. Steht dem alten Besitzer noch etwas aus, verlangt die
 * Übergabe eine ausdrückliche Wahl (`carry`); nur mit ihr gehen die
 * unzugestellten Ereignisse mit derselben `eventId` an den neuen Besitzer.
 * Schon zugestellte Ereignisse bleiben beim alten. Mit `expected` gilt die
 * Übergabe nur für die Revision, die der Nutzer in der Vorschau sah.
 */
import type { SessionId } from '../brands'
import { isFinal, type Interaction } from './interaction'
import { refuse, type Refusal } from './reasons'

/** Wer nach der Übergabe Antworten empfängt: der Principal in seiner Session. */
export interface HandoverTarget {
  principal: string
  sessionId: SessionId
}

/** Ist der Empfänger der jetzige Besitzer? */
export const ownsNow = (interaction: Interaction, target: HandoverTarget): boolean =>
  interaction.owner.principal === target.principal && interaction.owner.sessionId === target.sessionId

export function handOver(
  interaction: Interaction,
  target: HandoverTarget,
  carry: boolean,
  expected?: number
): Interaction | Refusal<'closed' | 'expired' | 'conflict'> {
  if (interaction.state === 'expired') return refuse('expired')
  if (isFinal(interaction.state)) return refuse('closed')
  if (ownsNow(interaction, target)) return refuse('conflict', '/sessionId')
  if (expected !== undefined && expected !== interaction.revision) return refuse('conflict', '/expected')
  const undelivered = interaction.events.length > interaction.acknowledged
  if (undelivered && !carry) return refuse('conflict', '/carry')
  return {
    ...interaction,
    owner: { ...interaction.owner, principal: target.principal, sessionId: target.sessionId },
    revision: interaction.revision + 1,
    // Ohne Ausstehendes ist die Bestätigung das Ende der Ereignisse, mit Mitnahme beginnt der neue Besitzer dort.
    handedOverAt: interaction.acknowledged
  }
}
