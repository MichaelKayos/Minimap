import type { AbsolutePath } from '../../shared/brands'
import { SETTLE_MS } from '../../shared/autopilot/watch'
import type { AutopilotDependencies } from './watcher-dependencies'

interface Checks {
  /** Tickets, deren Worktree ein frisches `git worktree list` nicht mehr kennt (`unlistedWorktrees`). */
  readonly gone: Set<string>
  /** Wann ein Ticket zuletzt so geprüft wurde; laufende Prüfungen ohne Zeit. */
  readonly checked: Map<string, number | undefined>
}

/**
 * Fragt Git frisch, ob der Worktree eines Fehlstarts aufgeräumt ist, den die
 * Worktrees nicht mehr melden (Q37): Erst dann fällt der Fehlstart weg. Melden
 * sie ihn nur noch nicht, bleibt er (Q13); scheitert Git, auch (Q84). Je Ticket höchstens eine Frage je
 * `SETTLE_MS`; eine Antwort „aufgeräumt“ liest neu.
 */
export function cleanedWorktrees(
  { ticketWorktree, now, log }: Pick<AutopilotDependencies, 'ticketWorktree' | 'now' | 'log'>,
  checksOf: (environmentPath: AbsolutePath) => Checks,
  read: (environmentPath: AbsolutePath) => void
) {
  return function checkGone(environmentPath: AbsolutePath, tickets: readonly string[]): void {
    const { gone, checked } = checksOf(environmentPath)
    for (const ticket of tickets) {
      if (gone.has(ticket) || checked.has(ticket)) {
        const at = checked.get(ticket)
        if (gone.has(ticket) || at === undefined || now() < at + SETTLE_MS) continue
      }
      checked.set(ticket, undefined)
      void ticketWorktree(environmentPath, ticket)
        .then((found) => {
          if (found !== undefined) return
          gone.add(ticket)
          read(environmentPath)
        })
        .catch((error: unknown) => log.error(`Autopilot prüft den Worktree von ${ticket}`, error))
        .finally(() => checked.set(ticket, now()))
    }
  }
}
