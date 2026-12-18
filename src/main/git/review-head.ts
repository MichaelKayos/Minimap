import type { AbsolutePath } from '../../shared/brands'
import { withoutReviewArtifacts } from '../../shared/git/review-artifacts'
import type { Ticket } from '../../shared/workflow/model'
import type { Worktrees } from './worktree-watch'

type Trees = Pick<Worktrees, 'details' | 'ticketWorktree'>

/**
 * Der geprüfte Commit im Worktree des Tickets, nur ohne offene Änderungen.
 * Minimaps eigene Prüfartefakte (Urteil, Belege, Review-Bugs, Runbook) zählen
 * nicht als offen (Q3, Q73), sonst sperrte schon das Prüfen jede Wiederholung.
 */
export async function reviewHead(worktrees: Trees | undefined, environment: AbsolutePath, item: Ticket) {
  if (!worktrees) return
  const path = item.worktree ?? (await worktrees.ticketWorktree(environment, item.path))
  if (typeof path !== 'string') return
  const details = await worktrees.details(environment, path)
  if (!details.ok || withoutReviewArtifacts(details, item.path).uncommitted?.length !== 0) return
  return details.head
}
