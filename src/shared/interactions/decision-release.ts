/**
 * Wann eine Entscheidung einen wartenden Workflow-Zweig freigibt (agent-driven-interactions/22, Q47,
 * auswahlseiten.md: „Ablehnung, Ablauf und fehlende Zustellung sind keine Zustimmung“). Reine Funktion über den
 * gespeicherten Stand; die Uhr kommt als `now`.
 *
 * Frei gibt nur das jüngste Ergebnis (`answer` oder `correction` mit Antwort) auf der gezeigten Fassung, dessen Feld
 * `field` eine der Optionen aus `values` trägt. Eigener Text, auch als Korrektur, und eine ausstehende Antwort lassen
 * den Zweig warten. Eine andere Option, Ablehnung, Ablauf und Schließen lehnen ab, auch nach einer früheren Freigabe:
 * Der Zweig rückt erst vor, wenn der Workflow die Freigabe gesehen und im Journal festgehalten hat. Eine beantwortete
 * Frage läuft nicht ab; eine Freigabe vor dem Ablaufdatum gilt auch, wenn der Workflow sie erst danach liest.
 * Eine Übergabe (Ticket 21) ändert nur den Besitzer, kein Ergebnis.
 */
import type { InteractionEventId } from './ids'
import { isDue, isOpen, type Interaction } from './interaction'
import type { InteractionEvent } from './events'

/**
 * Was als Freigabe gilt: die Optionen eines Antwortfelds (Workflow), optional nur für eine Fassung, oder jede
 * gesendete Antwort der gezeigten Fassung, auch eigener Text (`anyAnswer`, die blockierende Frage eines
 * Autopilot-Laufs, Q94). Eine Ablehnung, ein Ablauf und das Schließen geben auch dann nicht frei.
 */
export type DecisionRelease =
  | { field: string; values: readonly string[]; version?: number }
  | { anyAnswer: true; version?: number }

export type DecisionVerdict =
  | { kind: 'released'; eventId: InteractionEventId; version: number }
  | { kind: 'refused'; cause: 'declined' | 'expired' | 'closed' | 'other_choice' | 'not_decision' }
  | { kind: 'open'; cause: 'missing' | 'pending' | 'custom_answer' | 'other_version' | 'spent' }

const RESULTS: readonly InteractionEvent['kind'][] = ['answer', 'custom_answer', 'correction']

/** Die Nutzlast des jüngsten Ergebnisses; `undefined` bei eigenem Text. */
function answerOf(event: InteractionEvent): Readonly<Record<string, unknown>> | undefined {
  if (event.kind === 'answer') return event.payload
  if (event.kind === 'correction' && 'answer' in event.payload) return event.payload.answer
  return undefined
}

type Refused = Extract<DecisionVerdict, { kind: 'refused' }>['cause']

/** Warum die Frage keine Freigabe mehr geben kann; `undefined`, solange sie es kann. */
function endedCause(interaction: Interaction, now: number): Refused | undefined {
  if (interaction.purpose !== 'decision') return 'not_decision'
  if (interaction.state === 'declined' || interaction.state === 'closed') return interaction.state
  // Eine beantwortete Frage läuft nicht mehr ab (`isOpen`): Eine Freigabe vor dem Ablaufdatum bleibt eine.
  const due = interaction.state === 'expired' || (isOpen(interaction.state) && isDue(interaction, now))
  return due ? 'expired' : undefined
}

export function decisionVerdict(
  interaction: Interaction | undefined,
  release: DecisionRelease,
  now: number
): DecisionVerdict {
  if (!interaction) return { kind: 'open', cause: 'missing' }
  const ended = endedCause(interaction, now)
  if (ended) return { kind: 'refused', cause: ended }
  if (release.version !== undefined && release.version !== interaction.version)
    return { kind: 'open', cause: 'other_version' }
  const result = interaction.events.findLast((event) => RESULTS.includes(event.kind))
  if (!result || result.version !== interaction.version) return { kind: 'open', cause: 'pending' }
  if ('anyAnswer' in release) return { kind: 'released', eventId: result.eventId, version: result.version }
  const payload = answerOf(result)
  if (!payload) return { kind: 'open', cause: 'custom_answer' }
  const value = payload[release.field]
  if (typeof value !== 'string' || !release.values.includes(value)) return { kind: 'refused', cause: 'other_choice' }
  return { kind: 'released', eventId: result.eventId, version: result.version }
}

/**
 * Eine Freigabe gilt je Lauf einmal: Ein Ergebnis, das schon galt, als das Warten begann, oder das ein früherer
 * Durchlauf verbraucht hat (`spent`), lässt den Lauf weiter warten, bis eine neue Antwort oder Korrektur kommt.
 */
export function unspent(verdict: DecisionVerdict, spent: readonly string[]): DecisionVerdict {
  return verdict.kind === 'released' && spent.includes(verdict.eventId) ? { kind: 'open', cause: 'spent' } : verdict
}
