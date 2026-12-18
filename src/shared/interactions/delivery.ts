/**
 * Abruf und Bestätigung freigegebener Ereignisse (vertrag.md, Zuständigkeit
 * der Versionen). Lesen quittiert nichts und ist wiederholbar: Dieselbe
 * Sequenz trägt immer dieselbe `eventId`. Ein leerer Abruf setzt den Cursor
 * nie über ungelesene Ereignisse. `ackThrough` bestätigt lückenlos bis zu
 * einer Sequenz, die es gibt; ein kleinerer Wert ändert nichts.
 *
 * Die Wartefrist (`waitMs`) ist nur eine Transportfrist: Läuft sie ab, kommt
 * `pending` mit unverändertem Cursor zurück; Interaktion, Revision und
 * Sequenzen bleiben, wie sie sind. Ablauf (`expiresAt`) ist davon getrennt.
 */
import * as v from 'valibot'
import type { InteractionEvent } from './events'
import { cursorSchema, type InteractionId } from './ids'
import { isFinal, type Interaction, type InteractionState } from './interaction'
import { refuse, type Refusal } from './reasons'

/** Das Ergebnis von create_interaction und wait_for_response (Kurzformat, structuredContent). */
export interface InteractionView {
  interactionId: InteractionId
  version: number
  revision: number
  state: InteractionState
  cursor: number
  event?: InteractionEvent
}

type CursorReason = 'invalid_input' | 'conflict'

/** Ein Cursor, den es gibt: ganzzahlig, 0 bis zur letzten Sequenz. */
function knownCursor(interaction: Interaction, cursor: unknown, path: string): number | Refusal<CursorReason> {
  if (!v.is(cursorSchema, cursor)) return refuse('invalid_input', path)
  return cursor <= interaction.events.length ? cursor : refuse('conflict', path)
}

const viewOf = (interaction: Interaction, cursor: number, event?: InteractionEvent): InteractionView => ({
  interactionId: interaction.id,
  version: interaction.version,
  revision: interaction.revision,
  state: interaction.state,
  cursor,
  ...(event && { event })
})

/** Das nächste Ereignis nach `afterSequence` mit dessen Sequenz als Cursor, sonst der Stand mit unverändertem Cursor. */
export function nextView(interaction: Interaction, afterSequence: unknown): InteractionView | Refusal<CursorReason> {
  const after = knownCursor(interaction, afterSequence, '/afterSequence')
  if (typeof after !== 'number') return after
  const event = interaction.events[after]
  return viewOf(interaction, event ? event.sequence : after, event)
}

/** Das Ergebnis von get_response. */
interface EventPage {
  interaction: Interaction
  events: readonly InteractionEvent[]
  /** Die letzte gelieferte Sequenz, ohne Ereignisse `afterSequence`. */
  cursor: number
  acknowledged: number
}

/** Bestätigt lückenlos bis `ackThrough`. Eine unbekannte Sequenz ist `conflict`, ein kleinerer Wert ändert nichts. */
export function acknowledge(interaction: Interaction, ackThrough: unknown): Interaction | Refusal<CursorReason> {
  const through = knownCursor(interaction, ackThrough, '/ackThrough')
  if (typeof through !== 'number') return through
  return through > interaction.acknowledged ? { ...interaction, acknowledged: through } : interaction
}

/** get_response: alle Ereignisse nach `afterSequence` in Reihenfolge und optional eine Bestätigung. */
export function readEvents(
  interaction: Interaction,
  afterSequence: unknown,
  ackThrough?: unknown
): EventPage | Refusal<CursorReason> {
  const after = knownCursor(interaction, afterSequence, '/afterSequence')
  if (typeof after !== 'number') return after
  const acked = ackThrough === undefined ? interaction : acknowledge(interaction, ackThrough)
  if ('reason' in acked) return acked
  const events = acked.events.slice(after)
  return { interaction: acked, events, cursor: events.at(-1)?.sequence ?? after, acknowledged: acked.acknowledged }
}

/** Ende der Wartefrist eines Aufrufs; `waitMs` 0 heißt: sofort antworten. */
export const waitDeadline = (startedAt: number, waitMs: number): number => startedAt + waitMs

/**
 * Ein Schritt von wait_for_response zur Zeit `now`: `ready` mit dem nächsten
 * Ereignis, `pending` nach Ende der Frist (keine Antwort, kein Ablauf) oder
 * `waiting`, solange die Frist läuft. Eine endgültige Interaktion ohne neues
 * Ereignis antwortet sofort mit ihrem Stand.
 */
type WaitStep = { kind: 'ready' | 'pending'; view: InteractionView } | { kind: 'waiting' }

export function waitStep(
  interaction: Interaction,
  afterSequence: unknown,
  { now, deadline }: { now: number; deadline: number }
): WaitStep | Refusal<CursorReason> {
  const view = nextView(interaction, afterSequence)
  if ('reason' in view) return view
  if (view.event) return { kind: 'ready', view }
  return isFinal(interaction.state) || now >= deadline ? { kind: 'pending', view } : { kind: 'waiting' }
}
