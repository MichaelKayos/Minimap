/**
 * Der nächste Schritt am offenen Ticket, für die Details und ihre Aktionen:
 * eine Session öffnen, die dich braucht oder läuft, sonst die nächste starten,
 * mit der Standard-Vorlage der Karte (session-templates/05).
 * Die Entscheidungen stehen in `ticket-view.ts`; hier nur die Verdrahtung mit den Stores.
 */
import { computed, type Ref } from 'vue'
import { closeRefusal } from '../../../shared/workflow/board'
import type { Ticket } from '../../../shared/workflow/model'
import { ticketEntry } from '../../../shared/workflow/templates'
import { useSessionsStore } from '../stores/sessions'
import { useSessionPanesStore } from '../stores/session-panes'
import { canOpen } from '../sessions/session-facts'
import { useWorkflowStateStore } from '../stores/workflow-state'
import { useWorkflowSessionsStore } from '../stores/workflow-sessions'
import { useWorkflowTemplatesStore } from '../stores/workflow-templates'
import { useWorkflowBoardStore } from '../stores/workflow-board'
import { nextSession } from '../workflow/ticket-view'

interface TicketFlags {
  /** Nur zu lesen: geschlossen, archiviert oder im eingestellten Feature. */
  closed: Ref<boolean>
  busy: Ref<boolean>
}

/**
 * Der nächste Start des Tickets und die verknüpfte Session dazu, für Karte und Details;
 * `off` (nur Details): Es gibt keinen, etwa weil das Ticket nur zu lesen ist.
 */
export function useNextSession(ticket: Ref<Ticket | undefined>, off?: Ref<boolean>) {
  const boardSessions = useWorkflowSessionsStore()
  const sessions = useSessionsStore()
  const next = computed(() => (ticket.value && !off?.value ? boardSessions.nextStart(ticket.value) : undefined))
  const session = computed(() => nextSession(next.value, sessions.sessions))
  return { next, session }
}

export function useTicketNextStep(ticket: Ref<Ticket | undefined>, { closed, busy }: TicketFlags) {
  const board = useWorkflowStateStore()
  const workflowTemplates = useWorkflowTemplatesStore()
  const workflow = useWorkflowBoardStore()
  const sessionPanes = useSessionPanesStore()

  const refusal = computed(() =>
    ticket.value ? closeRefusal(ticket.value, board.tickets, board.doneInMain) : 'closed'
  )
  const { next, session } = useNextSession(ticket, closed)
  const openFirst = computed(() =>
    next.value?.preferOpen && session.value && canOpen(session.value) ? session.value : undefined
  )
  /* Der Start mit der Standard-Vorlage der Karte; der Pfeil daneben wählt eine andere. */
  const entry = computed(() => (ticket.value ? ticketEntry(ticket.value) : 'ticket'))
  const template = computed(() => workflowTemplates.defaultTemplate(entry.value))
  /** `withOptions`: Alt+Klick auf den Start, in den Dialog „Neue Session“ (session-templates/11). */
  function primary(withOptions = false): void {
    const current = ticket.value
    if (!current || busy.value) return
    if (openFirst.value) void sessionPanes.openSession(openFirst.value)
    // Läuft schon eine Session, fragt der Start erst nach (session-templates/11).
    else if (next.value?.canStart) workflow.requestStart(current.path, withOptions)
  }

  return { refusal, next, openFirst, entry, template, primary }
}
