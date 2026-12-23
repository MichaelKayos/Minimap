/**
 * Ein Vorschlag zum C4-Modell wird zur neuen Fassung (agent-driven-interactions/51, specs/gestaltung-c4.md „Annahme
 * erzeugt eine neue Version“): eine Aktion des Nutzers im Rahmen, nie des Agenten. Der Inhalt läuft wie bei der Anlage
 * durch `readContent` (Form und alle Fachregeln des Kurztyps `architecture`). `expected` ist die Fassung, gegen die der
 * Vorschlag gilt; ist inzwischen eine neuere gezeigt, ist das `conflict` an `/baseVersion` und nichts ändert sich.
 * So kann eine alte Antwort oder ein alter Vorschlag die neue Fassung nicht überschreiben.
 */
import { readContent, reviseInteraction, type Interaction } from '../interaction'
import { refuse, type Refusal } from '../reasons'
import type { C4Model } from './model'

type ModelRevisionRefusal = Refusal<
  'conflict' | 'closed' | 'expired' | 'invalid_input' | 'limit_exceeded' | 'unsupported'
>

export function reviseArchitecture(
  interaction: Interaction,
  model: C4Model,
  expected: number,
  now: number
): Interaction | ModelRevisionRefusal {
  if (interaction.content.type !== 'architecture') return refuse('unsupported', '/content')
  const read = readContent({ type: 'architecture', ...model })
  if ('reason' in read) return read
  return reviseInteraction(interaction, { baseVersion: expected, content: read.content }, now)
}
