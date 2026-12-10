/**
 * „Datei öffnen“ eines Tickets (worktree-management/12): Gilt die Fassung aus
 * einem Worktree, öffnet der Hauptprozess deren Datei; welcher Ordner gilt,
 * bestimmt er, nicht die Seite. Sonst, oder gilt inzwischen wieder der
 * Hauptordner, zeigt `show` die Datei in der Vorschau. Öffnet das System sie
 * nicht, sagt es ein Hinweis.
 */
import type { Ticket } from '../../../shared/workflow/model'
import { api } from '../app/api'
import { m } from '../composables/use-i18n'
import { reportError } from '../shell/report-error'
import { useNoticesStore } from '../stores/notices'

export async function openTicketFile(
  ticket: Pick<Ticket, 'path' | 'worktree'>,
  show: (path: string) => unknown
): Promise<void> {
  if (ticket.worktree) {
    try {
      const opened = await api.workflow.openTicketFile({ path: ticket.path })
      if (opened.kind === 'failed') useNoticesStore().showNotice(m().workflow.ticket.openFileFailed)
      if (opened.kind !== 'main') return
    } catch (error) {
      reportError('Ticketdatei im Worktree öffnen', error)
      return
    }
  }
  void show(ticket.path)
}
