/**
 * Port „Reichweite der Zustellung“ (agent-driven-interactions/08, Q28): was
 * der Provider über ein offenes wait_for_response hinaus kann, um einen
 * ausstehenden Zustellauftrag zu erledigen. Aktive Zustellung nur, soweit
 * unterstützt; ein neuer Lauf nur mit gültiger Erlaubnis. Ohne beides bleibt
 * der Auftrag sichtbar ausstehend.
 *
 * Claude Code kann ein Ereignis nicht in eine laufende Session geben, und die
 * Erlaubnis zum Start eines Laufs fehlt bis Ticket 10: Die App nimmt darum
 * `NO_REACH`.
 */
import type { SessionId } from '../../shared/brands'
import type { OutstandingDelivery } from '../../shared/interactions/delivery'

export interface InteractionReach {
  /** Gibt das Ereignis aktiv in die laufende Session; fehlt, wo der Provider das nicht kann. `true`: übergeben. */
  push?(environmentId: string, delivery: OutstandingDelivery): Promise<boolean>
  /** Darf für die Session jetzt ein neuer Lauf starten: ausdrückliche Erlaubnis und kein Lauf, der schon schreibt. */
  permitsRun(environmentId: string, sessionId: SessionId): boolean
  /** Startet den erlaubten Lauf; `true`: gestartet. Er holt den Auftrag wie jeder Lauf über wait_for_response ab. */
  startRun(environmentId: string, sessionId: SessionId): Promise<boolean>
}

/** Keine aktive Zustellung und keine Erlaubnis: Jeder Auftrag ohne offenes Warten bleibt ausstehend. */
export const NO_REACH: InteractionReach = {
  permitsRun: () => false,
  startRun: () => Promise.resolve(false)
}
