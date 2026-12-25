import type { AbsolutePath } from '../../shared/brands'
import type { NotStarted } from '../../shared/contract/workflow-runs'
import type { Disposable } from './disposable'

/** Der Anspruch eines Workflows auf ein Ticket seiner Umgebung (`workflowTicketClaim`). */
export type ClaimTicket = (ticket: string) => Promise<Disposable | { reason: NotStarted }>

/**
 * Höchstens ein automatischer Weg je Ticket und Umgebung (workflows/28): Autopilot und Workflow-Auslöser fragen
 * vor jedem Start dieselbe Instanz. `claim` antwortet ohne zu warten, damit zwischen Prüfen und Reservieren niemand
 * dazwischenkommt.
 */
export interface TicketClaims {
  /**
   * Hält das Ticket (`ticket` relativ zur Umgebung), bis der Aufrufer es freigibt. `held`: Ein laufender Start oder ein
   * Workflow-Lauf, der noch nicht zu Ende ist, hält es schon. `journal`: Das Laufjournal ist nicht lesbar, und in
   * dieser Umgebung könnte ein Workflow es halten.
   */
  claim(environment: AbsolutePath, ticket: string): Disposable | { reason: 'held' | 'journal' }
}
