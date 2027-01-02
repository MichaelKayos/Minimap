import type { AbsolutePath } from '../../shared/brands'
import type { PathPlatform } from '../../shared/path-containment'
import { retryRefusal, type RetryOutcome } from '../../shared/autopilot/retry'
import type { SettlingStart } from '../../shared/autopilot/watch'
import type { LaunchOutcome } from './folder-starts'
import { ticketClaim } from '../../shared/workflow/ticket-claim'
import { sessionLookup } from '../../shared/workflow/board'
import { awaitedSessions, queueFor, retrySettings, type Look } from './start-selection'
import type { guardStore } from './guard-store'
import type { TicketStartSettings } from './start-ticket'

interface RetryParts {
  platform: PathPlatform
  store: ReturnType<typeof guardStore>
  look(path: AbsolutePath): Promise<Look | undefined>
  startsOf(path: AbsolutePath): { starting: Set<string>; settling: SettlingStart[] }
  launch(
    path: AbsolutePath,
    ticket: string,
    options: { manual: boolean; settings: TicketStartSettings }
  ): Promise<LaunchOutcome>
}

export function manualRetry({ look, startsOf, launch, store, platform }: RetryParts) {
  /**
   * Ein auseinandergelaufener Branch braucht die Person (Q100). Offene Änderungen halten den Klick nicht auf: Sie sind
   * die Arbeit, die weitergehen soll, und bleiben, wie sie sind (laufgrenzen/05). Von selbst startet der Wächter dort nie.
   */
  const diverged = (ticket: string, queue: ReturnType<typeof queueFor>): boolean =>
    queue.stuck.some((entry) => entry.ticket.path === ticket && entry.syncProblem === 'diverged')

  /**
   * „Erneut starten“ (Q36): startet genau dieses Ticket sofort, auch wenn der
   * Autopilot aus oder angehalten ist oder alle Plätze belegt sind; zählt
   * nicht zu den Fehlstarts. Nach *Vorbereitung gescheitert* bereitet der
   * Start den Worktree noch einmal vor. Läuft ein Start des Tickets, gelang er
   * gerade, arbeitet in seinem Worktree eine Session, ist ihr Status oder
   * die Liste unbekannt (Q75) oder fehlt der Ordner seines Worktrees (Q77):
   * der Grund (`retryRefusal`), kein zweiter Prozess daneben, kein zweiter Worktree.
   */
  return async function retry(environmentPath: AbsolutePath, ticket: string): Promise<RetryOutcome> {
    const current = await look(environmentPath)
    if (!current) return { reason: 'unknown' }
    // Seine Session ruht nur für eine Fastlane und geht von selbst weiter (workflows/89).
    if (current.halted?.includes(ticket)) return { reason: 'working' }
    const queue = queueFor(current, store.config(environmentPath))
    if (diverged(ticket, queue)) return { reason: 'diverged' }
    if (queue.remote?.some((entry) => entry.ticket === ticket)) return { reason: 'working' }
    const { sessions, worktrees, snapshot } = current
    // Nach dem Warten geprüft: Ein zweites „Erneut starten“ kann inzwischen gestartet sein.
    const { starting, settling } = startsOf(environmentPath)
    const awaited = awaitedSessions(current)
    const refused = retryRefusal(ticket, { starting, settling, worktrees, sessions, awaited, platform })
    if (refused) return { reason: refused }
    const linked = snapshot.tickets.find((item) => item.path === ticket)
    const claim = linked && ticketClaim(linked, sessionLookup(sessions), awaited)
    if (claim) return { reason: claim.reason === 'live' ? 'working' : 'unknown' }
    const last = store.memory(environmentPath).failures.find((failed) => failed.ticket === ticket)
    const settings = retrySettings(store.config(environmentPath), last)
    if (!store.take(environmentPath)) return { reason: 'unknown' }
    const result = await store
      .writing(environmentPath, () => launch(environmentPath, ticket, { manual: true, settings }))
      .finally(() => {
        if (!starting.size && !store.config(environmentPath).on) store.release(environmentPath)
      })
    return 'reason' in result ? { reason: result.reason } : { sessionId: result.sessionId }
  }
}
