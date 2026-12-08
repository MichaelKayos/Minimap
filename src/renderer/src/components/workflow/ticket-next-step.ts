/**
 * Der nächste Schritt am offenen Ticket, für die Details und ihre Aktionen:
 * eine Session öffnen, die dich braucht oder läuft, sonst die nächste starten,
 * mit der Standard-Vorlage der Karte (session-templates/05). Dazu die Zeile
 * über den Aktionen: was der Hauptknopf bewirkt oder warum er nicht geht.
 * Die Entscheidungen stehen in `ticket-view.ts`; hier nur die Verdrahtung mit den Stores.
 */
import { computed, type Ref } from 'vue'
import { closeRefusal } from '../../../../shared/workflow/board'
import { statusLineWord as trackerStatus } from '../../../../shared/workflow/markdown'
import type { Ticket } from '../../../../shared/workflow/model'
import { ticketEntry } from '../../../../shared/workflow/templates'
import { useMessages } from '../../i18n'
import { useSessionsStore } from '../../stores/sessions'
import { canOpen, useTerminalsStore } from '../../stores/terminals'
import { useWorkflowStore } from '../../stores/workflow'
import { footerHint as footerHintOf, nextSession } from './ticket-view'

interface TicketFlags {
  /** Nur zu lesen: geschlossen, archiviert oder im eingestellten Feature. */
  closed: Ref<boolean>
  /** „Wieder öffnen“ geht. */
  reopenable: Ref<boolean>
  busy: Ref<boolean>
}

export function useTicketNextStep(ticket: Ref<Ticket | undefined>, { closed, reopenable, busy }: TicketFlags) {
  const workflow = useWorkflowStore()
  const sessions = useSessionsStore()
  const terminals = useTerminalsStore()
  const t = useMessages()

  const refusal = computed(() => (ticket.value ? closeRefusal(ticket.value, workflow.tickets) : 'closed'))
  const next = computed(() => (ticket.value && !closed.value ? workflow.nextStart(ticket.value) : undefined))
  const openFirst = computed(() => {
    const session = next.value?.preferOpen ? nextSession(next.value, sessions.sessions) : undefined
    return session && canOpen(session) ? session : undefined
  })
  /* Der Start mit der Standard-Vorlage der Karte; der Pfeil daneben wählt eine andere. */
  const entry = computed(() => (ticket.value ? ticketEntry(ticket.value) : 'ticket'))
  const template = computed(() => workflow.defaultTemplate(entry.value))
  const footerHint = computed(() => {
    const current = ticket.value
    if (!current) return ''
    const target = template.value && workflow.moveOf(current, template.value)
    return footerHintOf(current, {
      reopenable: reopenable.value,
      resolvedFromWord: trackerStatus(current.resolvedFrom),
      next: next.value,
      openFirst: openFirst.value,
      tickets: workflow.tickets,
      target: target ? workflow.columnTitle(target) : undefined
    }, t.value.workflow)
  })

  /** `withOptions`: Alt+Klick auf den Start, in den Dialog „Neue Session“ (session-templates/11). */
  function primary(withOptions = false): void {
    const current = ticket.value
    if (!current || busy.value) return
    if (openFirst.value) void terminals.openSession(openFirst.value)
    // Läuft schon eine Session, fragt der Start erst nach (session-templates/11).
    else if (next.value?.canStart) workflow.requestStart(current.path, withOptions)
  }

  return { refusal, next, openFirst, entry, template, footerHint, primary }
}
