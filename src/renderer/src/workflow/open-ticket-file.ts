/**
 * „Datei öffnen“ eines Tickets (worktree-management/12): Gilt die Fassung aus
 * einem Worktree, öffnet der Hauptprozess deren Datei; welcher Ordner gilt,
 * bestimmt er, nicht die Seite. Sonst, oder gilt inzwischen wieder der
 * Hauptordner, zeigt `show` die Datei in der Vorschau.
 */
import type { Ticket } from '../../../shared/workflow/model'
import { api } from '../app/api'

export async function openTicketFile(
  ticket: Pick<Ticket, 'path' | 'worktree'>,
  show: (path: string) => unknown
): Promise<void> {
  if (ticket.worktree) {
    try {
      if ((await api.workflow.openTicketFile({ path: ticket.path })).kind !== 'main') return
    } catch {
      return
    }
  }
  void show(ticket.path)
}
