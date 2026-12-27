/**
 * Nutzerantworten als Übergänge (Q24–Q27, vertrag.md). Der vertrauenswürdige
 * Rahmen legt eine Übermittlung mit `eventId`, der gezeigten `version`, `kind`,
 * `payload` und bei Korrekturen `supersedes` vor; die ID entsteht einmal beim
 * Bestätigen. Daraus wird genau ein Ereignis mit der nächsten Sequenz.
 *
 * - Dieselbe `eventId` mit gleichem Inhalt ergibt kein zweites Ereignis
 *   (Wiederholung, Fensterwechsel), mit anderem Inhalt `conflict`.
 * - Eine Antwort gehört zur gezeigten Fassung; eine andere `version` ist
 *   `conflict` und verlangt eine erneute Bestätigung.
 * - `answer` prüft das Nutzschema, ohne eines den Kurztyp. `custom_answer` bleibt außerhalb des
 *   Schemas, beantwortet keine Pflichtauswahl und lässt die Frage offen.
 * - `correction` ist append-only und verweist mit `supersedes` auf ein
 *   früheres Ergebnis, das noch nicht ersetzt ist; nichts wird zurückgenommen.
 * - `request` und `feedback` lassen die Frage offen und können sich wiederholen.
 */
import { isRecord } from '../util/as-object'
import { checkAnswer } from './answer-schema'
import { sameJson } from './canonical-json'
import { CONTRACT_VERSION, readEvent, type EventKind, type EventOf, type InteractionEvent } from './events'
import { finalReason, withEvent, type Interaction, type InteractionState } from './interaction'
import type { Purpose } from './purposes'
import { quickAnswerProblem } from './quick/read'
import { refuse, type Refusal } from './reasons'

/** Welche Antworten ein Zweck annimmt; `expired` und `closed` erzeugt nur der Host. */
export const RESPONSE_KINDS: Readonly<Record<Purpose, readonly EventKind[]>> = {
  decision: ['answer', 'custom_answer', 'request', 'feedback', 'correction', 'declined'],
  quiz: ['quiz_result', 'request', 'feedback'],
  report: ['request', 'feedback']
}

/** Ergebnisse, die eine Korrektur ersetzen kann. */
const CORRECTABLE: readonly EventKind[] = ['answer', 'custom_answer', 'correction']

export interface Submitted {
  interaction: Interaction
  event: InteractionEvent
  /** `true`: dieselbe Übermittlung kam schon an; kein neues Ereignis. */
  repeated: boolean
}

type SubmitReason = 'invalid_input' | 'unsupported' | 'limit_exceeded' | 'conflict' | 'expired' | 'closed'

type Rule = InteractionState | Refusal<'invalid_input' | 'conflict'>

/** Dieselbe Übermittlung wie ein vorhandenes Ereignis: gleiche Art, Fassung, Nutzlast und Bezug. */
const sameSubmission = (event: InteractionEvent, raw: Record<string, unknown>): boolean =>
  sameJson(
    [event.kind, event.version, event.payload, 'supersedes' in event ? event.supersedes : undefined],
    [raw['kind'], raw['version'], raw['payload'], raw['supersedes']]
  )

/**
 * Prüft eine strukturierte Antwort: am eigenen Nutzschema, sonst am Kurztyp
 * (`quick/index.ts`, etwa `{ optionId }` für choice); andere Inhalte prüft nichts.
 */
const answerProblem = (interaction: Interaction, payload: Readonly<Record<string, unknown>>, base: string) =>
  interaction.schema
    ? checkAnswer(interaction.schema, payload, base)
    : quickAnswerProblem(interaction.content, payload, base)

function answerRule(interaction: Interaction, event: EventOf<'answer'>): Rule {
  if (interaction.state === 'answered') return refuse('conflict', '/kind')
  return answerProblem(interaction, event.payload, '/payload') ?? 'answered'
}

function correctionRule(interaction: Interaction, event: EventOf<'correction'>): Rule {
  const target = interaction.events.find((earlier) => earlier.eventId === event.supersedes)
  const replaced = interaction.events.some(
    (earlier) => 'supersedes' in earlier && earlier.supersedes === event.supersedes
  )
  if (!target || !CORRECTABLE.includes(target.kind) || replaced) return refuse('conflict', '/supersedes')
  if (!('answer' in event.payload)) return interaction.state
  return answerProblem(interaction, event.payload.answer, '/payload/answer') ?? 'answered'
}

/** Der Zustand nach dem Ereignis oder der Grund, warum es nicht passt. */
function ruleFor(interaction: Interaction, event: InteractionEvent): Rule {
  if (event.kind === 'answer') return answerRule(interaction, event)
  if (event.kind === 'correction') return correctionRule(interaction, event)
  if (event.kind !== 'declined') return interaction.state
  return interaction.state === 'answered' ? refuse('conflict', '/kind') : 'declined'
}

/** Eine schon angekommene Übermittlung: dasselbe Ereignis oder `conflict`. */
function repeated(interaction: Interaction, raw: Record<string, unknown>): Submitted | Refusal<'conflict'> | undefined {
  const known = interaction.events.find((event) => event.eventId === raw['eventId'])
  if (!known) return undefined
  return sameSubmission(known, raw) ? { interaction, event: known, repeated: true } : refuse('conflict', '/eventId')
}

/**
 * Nimmt eine Antwort des Nutzers auf. `now` prüft das Ablaufdatum: Nach ihm
 * ist jede neue Antwort `expired`, auch bevor der Host `expired` angehängt hat.
 */
export function submitResponse(interaction: Interaction, raw: unknown, now: number): Submitted | Refusal<SubmitReason> {
  if (!isRecord(raw)) return refuse('invalid_input', '')
  const again = repeated(interaction, raw)
  if (again) return again
  const sequence = interaction.events.length + 1
  const event = readEvent({ ...raw, contract: CONTRACT_VERSION, interactionId: interaction.id, sequence })
  if ('reason' in event) return event
  const final = finalReason(interaction, now)
  if (final) return final
  if (!RESPONSE_KINDS[interaction.purpose].includes(event.kind)) return refuse('unsupported', '/kind')
  if (event.version !== interaction.version) return refuse('conflict', '/version')
  const state = ruleFor(interaction, event)
  if (typeof state !== 'string') return state
  return { interaction: withEvent(interaction, event, state), event, repeated: false }
}
