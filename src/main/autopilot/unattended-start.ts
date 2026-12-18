/**
 * Der Start ohne Klick als Objekt, einmal im Zusammenbau angelegt
 * (always-on-agents/03). Der Wächter (always-on-agents/04) und „Erneut
 * starten“ rufen `start`; was ein Start tut, steht in `start-ticket.ts`.
 */
import type { AbsolutePath } from '../../shared/brands'
import type { UnattendedStartOutcome } from '../../shared/autopilot/unattended-start'
import { startTicketUnattended, type TicketStartSettings, type UnattendedStartDependencies } from './start-ticket'

export function createUnattendedStart(deps: UnattendedStartDependencies) {
  return {
    /** Startet das Ticket (Pfad relativ zur Umgebung) ohne Klick; siehe `startTicketUnattended`. */
    start: (
      environmentPath: AbsolutePath,
      ticketPath: string,
      settings?: TicketStartSettings
    ): Promise<UnattendedStartOutcome> => startTicketUnattended(deps, environmentPath, ticketPath, settings)
  }
}

export type UnattendedStart = ReturnType<typeof createUnattendedStart>
