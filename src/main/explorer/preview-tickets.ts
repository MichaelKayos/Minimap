/**
 * Tickets der HTML-Vorschau (Spec 4.1): Ein Ticket ist ein zufälliger, nicht
 * erratbarer Wert für eine Hälfte eines Fensters und ihre Datei. Die Adresse
 * des Rahmens trägt nur das Ticket; wer es nicht kennt, bekommt nichts.
 * Es gilt, bis der Aussteller es beendet (Wechsel der Datei, Ende des Fensters).
 *
 * Die Tabelle baut der Zusammenbau einmal (`app/compose.ts`) und reicht sie an
 * die Vorschau und an das Schema, nicht als Zustand auf Modulebene (technik/124).
 */
import { randomBytes } from 'node:crypto'
import type { PreviewSlot } from '../../shared/explorer'
import type { Disposable } from '../page/window-scope'

/** Was ein Ticket zeigt: diese Datei der Umgebung in dieser Hälfte. */
export interface TicketTarget {
  environmentPath: string
  slot: PreviewSlot
  entry: string
}

/** Ein ausgestelltes Ticket; `dispose` beendet es. */
interface IssuedTicket extends Disposable {
  readonly ticket: string
}

export interface PreviewTickets {
  /** Stellt ein neues Ticket aus: 32 zufällige Bytes als Hex. */
  issueTicket(target: TicketTarget): IssuedTicket
  /** Das Ziel eines gültigen Tickets, sonst `undefined`. */
  targetOf(ticket: string): TicketTarget | undefined
}

export function createPreviewTickets(): PreviewTickets {
  const tickets = new Map<string, TicketTarget>()
  return {
    issueTicket(target) {
      const ticket = randomBytes(32).toString('hex')
      tickets.set(ticket, target)
      return { ticket, dispose: () => void tickets.delete(ticket) }
    },
    targetOf: (ticket) => tickets.get(ticket)
  }
}
